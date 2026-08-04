"""Build the demo listing set.

Two sources, one output:

  * NHTSA vPIC (https://vpic.nhtsa.dot.gov/api/) -- free, no key, no rate limit. It is
    the only genuinely open vehicle API of real substance, and it gives us authoritative
    make/model spellings plus body-class and fuel data straight from manufacturer
    filings. Used to *verify and expand* the local catalogue.
  * The local catalogue in catalog.py -- vPIC knows what a car is called but nothing
    about price, cargo volume or what it costs to run, so the commercial attributes
    come from here.

Listings themselves (price, mileage, seller, equipment) are synthesised deterministically
from a fixed seed, so the demo set is reproducible and diffable.

    python -m marketplace.seed                 # offline, 240 listings
    python -m marketplace.seed --online        # enrich catalogue from vPIC first
    python -m marketplace.seed -n 500 --seed 7
"""

from __future__ import annotations

import argparse
import json
import math
import random
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path
from typing import Dict, List, Optional

from . import catalog, vehicle_images

VPIC_BASE = "https://vpic.nhtsa.dot.gov/api/vehicles"
DATA_DIR = Path(__file__).parent / "data"
OUT_FILE = DATA_DIR / "listings.json"

CURRENT_YEAR = 2026


# --------------------------------------------------------------------------------
# vPIC client
# --------------------------------------------------------------------------------
def _vpic_get(path: str, timeout: int = 20) -> Optional[dict]:
    url = f"{VPIC_BASE}/{path}"
    sep = "&" if "?" in url else "?"
    url = f"{url}{sep}format=json"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "flood-marketplace/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, urllib.error.HTTPError, ssl.SSLError, TimeoutError, OSError) as exc:
        print(f"  vPIC unreachable ({type(exc).__name__}: {exc})", file=sys.stderr)
        return None


def vpic_models_for_make(make: str) -> List[str]:
    """Every model vPIC has on file for a make."""
    payload = _vpic_get(f"GetModelsForMake/{urllib.parse.quote(make)}")
    if not payload:
        return []
    return sorted({row.get("Model_Name", "").strip() for row in payload.get("Results", []) if row.get("Model_Name")})


def vpic_decode_vin(vin: str) -> Dict[str, str]:
    """Decode one VIN into the fields a listing page cares about."""
    payload = _vpic_get(f"DecodeVinValues/{urllib.parse.quote(vin)}")
    if not payload or not payload.get("Results"):
        return {}
    row = payload["Results"][0]
    keep = {
        "Make": "make", "Model": "model", "ModelYear": "year", "BodyClass": "body_class",
        "FuelTypePrimary": "fuel", "EngineHP": "power_hp", "DisplacementCC": "engine_ccm",
        "DriveType": "drive", "Doors": "doors", "Manufacturer": "manufacturer",
        "PlantCountry": "plant_country", "EngineCylinders": "cylinders",
        "TransmissionStyle": "transmission", "Series": "series", "Trim": "trim",
    }
    return {out: str(row[src]).strip() for src, out in keep.items() if row.get(src)}


def enrich_catalogue_from_vpic() -> Dict[str, List[str]]:
    """Cross-check catalogue makes against vPIC and report what it knows."""
    verified: Dict[str, List[str]] = {}
    for make in catalog.MAKES:
        models = vpic_models_for_make(make)
        if models:
            verified[make] = models
            print(f"  {make}: {len(models)} models known to vPIC")
        else:
            print(f"  {make}: no vPIC data")
    return verified


# --------------------------------------------------------------------------------
# listing synthesis
# --------------------------------------------------------------------------------
def _vin(rng: random.Random) -> str:
    alphabet = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789"  # no I, O, Q -- as per VIN spec
    return "".join(rng.choice(alphabet) for _ in range(17))


def _depreciate(price_new: float, age: int, km: int, reliability: float) -> int:
    """Rough EU residual-value curve: steep first 3 years, then flattening."""
    residual = 1.0
    for year in range(age):
        rate = 0.22 if year == 0 else 0.17 if year < 3 else 0.11 if year < 8 else 0.07
        rate -= (reliability - 4.0) * 0.012  # sought-after brands hold value
        residual *= (1 - max(rate, 0.03))
    expected_km = max(age, 1) * 15000
    km_penalty = max(-0.18, min(0.10, (expected_km - km) / max(expected_km, 1) * 0.22))
    residual *= (1 + km_penalty)
    return max(900, int(round(price_new * residual / 50) * 50))


def _power_for(model: dict, rng: random.Random, fuel: str) -> int:
    lo, hi = model["power_hp"]
    if fuel in ("electric", "phev"):
        lo = int(lo + (hi - lo) * 0.35)
    pick = rng.triangular(lo, hi, lo + (hi - lo) * 0.32)
    return int(round(pick / 5) * 5)


def _consumption(model: dict, fuel: str, power_hp: int, rng: random.Random) -> float:
    base = float(model["cons"])
    lo, hi = model["power_hp"]
    power_factor = 1 + ((power_hp - lo) / max(hi - lo, 1)) * 0.35
    fuel_factor = {
        "diesel": 0.84, "petrol": 1.0, "hybrid": 0.72, "phev": 0.42,
        "lpg": 1.22, "cng": 0.95, "electric": 1.0,
    }.get(fuel, 1.0)
    value = base * power_factor * fuel_factor * rng.uniform(0.94, 1.08)
    return round(value, 1)


def _equipment(model: dict, price: int, rng: random.Random) -> List[str]:
    richness = min(0.85, 0.22 + price / 90000)
    count = max(3, int(len(catalog.EQUIPMENT) * richness * rng.uniform(0.55, 1.0)))
    picked = rng.sample(catalog.EQUIPMENT, min(count, len(catalog.EQUIPMENT)))
    if model["tow_kg"] >= 1500 and rng.random() < 0.35 and "Vučna kuka" not in picked:
        picked.append("Vučna kuka")
    return sorted(picked)


def _description(model: dict, fuel: str, year: int, km: int, owners: int, rng: random.Random) -> str:
    openers = [
        f"{model['make']} {model['model']} iz {year}. u vrlo dobrom stanju.",
        f"Prodajem {model['make']} {model['model']}, {year}. godište.",
        f"{model['make']} {model['model']} — redovno servisiran, {km:,} km.".replace(",", "."),
    ]
    middles = [
        "Auto je garažiran i nije imao većih kvarova.",
        "Servisna knjiga uredna, svi servisi rađeni u ovlaštenom servisu.",
        "Prvi vlasnik, kupljen nov u salonu." if owners == 1 else f"{owners}. vlasnik, sve uredno prepisano.",
        "Redovno održavan, nedavno zamijenjeno ulje i filteri.",
    ]
    closers = [
        "Moguća zamjena uz doplatu. Cijena je fiksna.",
        "Dolazak i probna vožnja po dogovoru.",
        "Registriran godinu dana. Nema ulaganja.",
        "Za sve dodatne informacije slobodno nazovite.",
    ]
    fuel_note = {
        "electric": "Baterija u odličnom stanju, punjenje do 80% u 30 min na brzoj punionici.",
        "phev": "Plug-in — do 50 km čisto električno, idealno za grad.",
        "hybrid": "Hibridni pogon, izuzetno ekonomičan u gradskoj vožnji.",
        "diesel": "Dizel — ekonomičan na dugim relacijama.",
    }.get(fuel, "")
    parts = [rng.choice(openers), rng.choice(middles)]
    if fuel_note:
        parts.append(fuel_note)
    parts.append(rng.choice(closers))
    return " ".join(parts)


def build_listing(idx: int, rng: random.Random, vpic_models: Dict[str, List[str]]) -> dict:
    model = rng.choice(catalog.CATALOG)
    listing_id = f"L{idx:05d}"

    age_max = min(14, CURRENT_YEAR - model["since"])
    age = int(rng.triangular(0, max(age_max, 1), min(4, max(age_max, 1))))
    year = CURRENT_YEAR - age
    month = rng.randint(1, 12)

    fuel = rng.choice(model["fuels"])
    condition = "new" if age == 0 and rng.random() < 0.45 else "used"

    if condition == "new":
        km = rng.randint(0, 50)
        owners = 0
    else:
        yearly = rng.triangular(6000, 32000, 14500)
        km = int(max(500, age * yearly + rng.uniform(-8000, 8000)) / 100) * 100
        owners = 1 if age <= 3 else rng.choices([1, 2, 3, 4], [40, 34, 18, 8])[0]

    power_hp = _power_for(model, rng, fuel)
    power_kw = int(round(power_hp * 0.7355))
    price = _depreciate(model["price_new"], age, km, model["reliability"])
    if condition == "new":
        price = int(model["price_new"] * rng.uniform(0.93, 1.02) / 50) * 50

    transmission = "automatic" if (
        fuel in ("electric", "hybrid", "phev")
        or rng.random() < 0.32 + model["price_new"] / 200000
    ) else "manual"

    awd = model["awd"] and rng.random() < 0.42
    drive = "awd" if awd else ("rwd" if model["segment"] in ("sports", "executive", "roadster") and rng.random() < 0.7 else "fwd")

    consumption = _consumption(model, fuel, power_hp, rng)
    if fuel == "electric":
        battery_kwh = round(rng.uniform(38, 91), 1)
        range_km = int(battery_kwh / consumption * 100 * rng.uniform(0.85, 1.0))
        co2 = 0
    else:
        battery_kwh = round(rng.uniform(8, 19), 1) if fuel == "phev" else None
        range_km = None
        factor = 26.5 if fuel == "diesel" else 23.2
        co2 = int(consumption * factor)

    city, country, lat, lon = rng.choice(catalog.CITIES)
    is_dealer = rng.random() < 0.63
    seller = {
        "type": "dealer" if is_dealer else "private",
        "name": rng.choice(catalog.DEALER_NAMES) if is_dealer else rng.choice(catalog.FIRST_NAMES),
        "rating": round(rng.uniform(3.6, 5.0), 1) if is_dealer else None,
        "reviews": rng.randint(12, 480) if is_dealer else None,
        "city": city, "country": country, "lat": lat, "lon": lon,
        "phone_verified": is_dealer or rng.random() < 0.7,
    }

    colour = rng.choice(vehicle_images.PAINTS)[0]
    equipment = _equipment(model, price, rng)
    posted = date(CURRENT_YEAR, 8, 4) - timedelta(days=int(rng.triangular(0, 75, 6)))

    variant_bits = [f"{power_hp} HP"]
    if awd:
        variant_bits.append({"Audi": "quattro", "BMW": "xDrive", "Mercedes-Benz": "4MATIC",
                             "Volkswagen": "4MOTION", "Škoda": "4x4"}.get(model["make"], "AWD"))
    if fuel == "diesel":
        variant_bits.append("TDI" if model["make"] in ("Volkswagen", "Audi", "Škoda") else "d")

    listing = {
        "id": listing_id,
        "vin": _vin(rng),
        "make": model["make"],
        "model": model["model"],
        "variant": " ".join(variant_bits),
        "title": f"{model['make']} {model['model']} {' '.join(variant_bits)}",
        "body_type": model["body"],
        "segment": model["segment"],
        "condition": condition,
        "price_eur": price,
        "price_negotiable": not is_dealer and rng.random() < 0.55,
        "vat_deductible": is_dealer and rng.random() < 0.4,
        "first_registration": f"{year}-{month:02d}",
        "year": year,
        "mileage_km": km,
        "fuel": fuel,
        "transmission": transmission,
        "drive": drive,
        "power_hp": power_hp,
        "power_kw": power_kw,
        "engine_ccm": 0 if fuel == "electric" else int(round(rng.uniform(1.0, 3.0) * 1000 / 50) * 50),
        "doors": model["doors"],
        "seats": model["seats"],
        "colour": colour,
        "consumption": consumption,
        "co2_g_km": co2,
        "battery_kwh": battery_kwh,
        "range_km": range_km,
        "cargo_l": model["cargo_l"],
        "clearance_mm": model["clearance_mm"],
        "tow_kg": model["tow_kg"],
        "length_mm": model["length_mm"],
        "owners": owners,
        "service_history": condition == "new" or rng.random() < 0.78,
        "accident_free": rng.random() < 0.88,
        "warranty_months": rng.choice([0, 6, 12, 24]) if is_dealer else 0,
        "next_inspection": f"{year + age + rng.randint(1, 2)}-{rng.randint(1, 12):02d}",
        "reliability": model["reliability"],
        "equipment": equipment,
        "description": _description(model, fuel, year, km, owners, rng),
        "seller": seller,
        "posted_at": posted.isoformat(),
        "views": rng.randint(20, 4200),
        "saved": rng.randint(0, 180),
        "vpic_verified": model["model"].split()[0].lower() in {
            m.lower() for m in vpic_models.get(model["make"], [])
        } if vpic_models else False,
    }

    # Images are rendered on demand by the API from (id, body, colour) rather than
    # inlined here -- keeps the dataset small enough to read and diff.
    listing["images"] = [f"/api/listings/{listing_id}/image.svg"]
    listing["image_count"] = rng.randint(4, 24)
    return listing


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate demo listings for the marketplace.")
    parser.add_argument("-n", "--count", type=int, default=240, help="how many listings")
    parser.add_argument("--seed", type=int, default=42, help="RNG seed (reproducible output)")
    parser.add_argument("--online", action="store_true", help="cross-check catalogue against NHTSA vPIC")
    parser.add_argument("--vin", help="decode a single VIN via vPIC and exit")
    parser.add_argument("--out", type=Path, default=OUT_FILE)
    args = parser.parse_args()

    if args.vin:
        decoded = vpic_decode_vin(args.vin)
        print(json.dumps(decoded, indent=2, ensure_ascii=False) if decoded else "VIN could not be decoded.")
        return 0 if decoded else 1

    vpic_models: Dict[str, List[str]] = {}
    if args.online:
        print("Cross-checking catalogue against NHTSA vPIC ...")
        vpic_models = enrich_catalogue_from_vpic()
        if not vpic_models:
            print("  no vPIC data available -- falling back to the local catalogue", file=sys.stderr)

    rng = random.Random(args.seed)
    listings = [build_listing(i + 1, rng, vpic_models) for i in range(args.count)]

    args.out.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "generated_for": f"{CURRENT_YEAR}-08",
        "count": len(listings),
        "seed": args.seed,
        "source": "NHTSA vPIC + local catalogue" if vpic_models else "local catalogue (offline)",
        "vpic_verified_makes": sorted(vpic_models.keys()),
        "listings": listings,
    }
    args.out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")

    size_mb = args.out.stat().st_size / 1_048_576
    print(f"Wrote {len(listings)} listings to {args.out} ({size_mb:.1f} MB)")
    prices = sorted(l["price_eur"] for l in listings)
    print(f"  price range: {prices[0]:,} - {prices[-1]:,} EUR (median {prices[len(prices)//2]:,})".replace(",", "."))
    print(f"  makes: {len({l['make'] for l in listings})}, models: {len({l['model'] for l in listings})}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
