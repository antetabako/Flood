"""Lifestyle matching: the feature the marketplace is actually built around.

Classifieds portals make you already know the answer -- you filter by body type and
fuel, which presumes you have worked out that you need an estate with a diesel. Most
buyers have not. They know how they live: two kids, a dog, 30.000 km a year, a garage
with no charger, and a hill that ices over in January.

So the wizard asks about the life, and this module translates that into vehicle
requirements, scores every listing against them, and -- importantly -- says *why*. Each
score comes back with the reasons that produced it, positive and negative, so the
recommendation is arguable rather than magical.

Scores are 0-100 and comparable only within one profile run.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

# --------------------------------------------------------------------------------
# the wizard
# --------------------------------------------------------------------------------
WIZARD: List[Dict[str, Any]] = [
    {
        "id": "household",
        "question": "Tko najčešće putuje s tobom?",
        "help": "Određuje koliko sjedala i prostora ti stvarno treba.",
        "type": "single",
        "options": [
            {"value": "solo", "label": "Uglavnom sam", "icon": "person"},
            {"value": "couple", "label": "U dvoje", "icon": "couple"},
            {"value": "small_family", "label": "Obitelj, 1–2 djece", "icon": "family"},
            {"value": "large_family", "label": "Obitelj, 3+ djece", "icon": "family-large"},
            {"value": "crew", "label": "Često vozim veće društvo", "icon": "group"},
        ],
    },
    {
        "id": "primary_use",
        "question": "Kako najviše koristiš auto?",
        "help": "Ovo najviše utječe na to koji pogon ti se isplati.",
        "type": "single",
        "options": [
            {"value": "city", "label": "Gradska vožnja i parkiranje", "icon": "city"},
            {"value": "commute", "label": "Dnevna migracija na posao", "icon": "commute"},
            {"value": "highway", "label": "Duge relacije autocestom", "icon": "highway"},
            {"value": "mixed", "label": "Kombinirano, svega pomalo", "icon": "mixed"},
            {"value": "work", "label": "Za posao — prijevoz alata/robe", "icon": "work"},
            {"value": "weekend", "label": "Vikendom i za izlete", "icon": "weekend"},
        ],
    },
    {
        "id": "annual_km",
        "question": "Koliko kilometara godišnje prijeđeš?",
        "help": "Ispod 10.000 km dizel se rijetko isplati, iznad 25.000 gotovo uvijek.",
        "type": "single",
        "options": [
            {"value": "under_8k", "label": "Manje od 8.000 km", "icon": "km-low"},
            {"value": "8_15k", "label": "8.000 – 15.000 km", "icon": "km-mid"},
            {"value": "15_25k", "label": "15.000 – 25.000 km", "icon": "km-mid"},
            {"value": "25_40k", "label": "25.000 – 40.000 km", "icon": "km-high"},
            {"value": "over_40k", "label": "Više od 40.000 km", "icon": "km-high"},
        ],
    },
    {
        "id": "parking",
        "question": "Gdje auto najčešće stoji?",
        "help": "Bez mjesta za punjenje električni auto gubi većinu prednosti.",
        "type": "single",
        "options": [
            {"value": "tight_street", "label": "Uska gradska ulica", "icon": "street"},
            {"value": "public", "label": "Javni parking / parkirna kuća", "icon": "parking"},
            {"value": "driveway", "label": "Vlastito dvorište", "icon": "driveway"},
            {"value": "garage_charger", "label": "Garaža s mogućnošću punjenja", "icon": "charger"},
        ],
    },
    {
        "id": "cargo",
        "question": "Što redovito prevoziš?",
        "help": "Možeš odabrati više stvari.",
        "type": "multi",
        "options": [
            {"value": "none", "label": "Ništa posebno", "icon": "none"},
            {"value": "stroller", "label": "Dječja kolica", "icon": "stroller"},
            {"value": "dog", "label": "Psa", "icon": "dog"},
            {"value": "sports", "label": "Bicikle, skije, opremu", "icon": "sports"},
            {"value": "tools", "label": "Alat i materijal", "icon": "tools"},
            {"value": "luggage", "label": "Puno prtljage na putovanjima", "icon": "luggage"},
        ],
    },
    {
        "id": "terrain",
        "question": "Kakvim terenom voziš?",
        "help": "Zimski uvjeti i makadam mijenjaju potrebu za pogonom i klirensom.",
        "type": "single",
        "options": [
            {"value": "urban", "label": "Grad i asfalt", "icon": "asphalt"},
            {"value": "hills", "label": "Brdovito područje", "icon": "hills"},
            {"value": "snow", "label": "Snijeg i led zimi", "icon": "snow"},
            {"value": "gravel", "label": "Makadam, šumski putevi", "icon": "gravel"},
            {"value": "offroad", "label": "Pravi off-road", "icon": "offroad"},
        ],
    },
    {
        "id": "towing",
        "question": "Vučeš li prikolicu?",
        "type": "single",
        "options": [
            {"value": "no", "label": "Ne", "icon": "no"},
            {"value": "light", "label": "Povremeno laganu prikolicu", "icon": "trailer-light"},
            {"value": "heavy", "label": "Redovito kamp-kućicu ili teret", "icon": "trailer-heavy"},
        ],
    },
    {
        "id": "budget",
        "question": "Koliki ti je budžet?",
        "help": "Gledamo i cijenu i procijenjeni trošak držanja kroz 3 godine.",
        "type": "budget",
        "options": [
            {"value": 8000, "label": "do 8.000 €"},
            {"value": 15000, "label": "do 15.000 €"},
            {"value": 25000, "label": "do 25.000 €"},
            {"value": 40000, "label": "do 40.000 €"},
            {"value": 70000, "label": "do 70.000 €"},
            {"value": 200000, "label": "bez ograničenja"},
        ],
    },
    {
        "id": "priorities",
        "question": "Što ti je najvažnije?",
        "help": "Odaberi do tri stvari — one dobivaju najveću težinu.",
        "type": "multi",
        "max": 3,
        "options": [
            {"value": "running_costs", "label": "Niski troškovi držanja", "icon": "cost"},
            {"value": "reliability", "label": "Pouzdanost", "icon": "reliability"},
            {"value": "comfort", "label": "Udobnost", "icon": "comfort"},
            {"value": "performance", "label": "Performanse", "icon": "performance"},
            {"value": "eco", "label": "Niska emisija", "icon": "eco"},
            {"value": "safety", "label": "Sigurnost", "icon": "safety"},
            {"value": "tech", "label": "Tehnologija i oprema", "icon": "tech"},
            {"value": "space", "label": "Prostor", "icon": "space"},
        ],
    },
    {
        "id": "driving_style",
        "question": "Kako voziš?",
        "type": "single",
        "options": [
            {"value": "calm", "label": "Mirno i ekonomično", "icon": "calm"},
            {"value": "normal", "label": "Normalno", "icon": "normal"},
            {"value": "dynamic", "label": "Dinamično, volim snagu", "icon": "dynamic"},
        ],
    },
]

ANNUAL_KM = {
    "under_8k": 6000, "8_15k": 11500, "15_25k": 20000,
    "25_40k": 32000, "over_40k": 48000,
}

SEATS_NEEDED = {"solo": 2, "couple": 4, "small_family": 5, "large_family": 6, "crew": 7}

CARGO_NEEDED = {  # litres
    "none": 0, "stroller": 400, "dog": 450, "sports": 500, "tools": 600, "luggage": 520,
}

# EUR. Rough EU averages -- exposed so the frontend can show what the maths assumed.
ENERGY_PRICES = {
    "petrol": 1.58, "diesel": 1.48, "lpg": 0.82, "cng": 1.15,
    "hybrid": 1.58, "phev": 1.10, "electric": 0.26,
}


# --------------------------------------------------------------------------------
# profile -> requirements
# --------------------------------------------------------------------------------
def build_requirements(profile: Dict[str, Any]) -> Dict[str, Any]:
    """Translate wizard answers into concrete vehicle requirements."""
    household = profile.get("household", "couple")
    use = profile.get("primary_use", "mixed")
    km = ANNUAL_KM.get(profile.get("annual_km", "8_15k"), 11500)
    parking = profile.get("parking", "public")
    cargo_answers = profile.get("cargo") or ["none"]
    terrain = profile.get("terrain", "urban")
    towing = profile.get("towing", "no")
    budget = int(profile.get("budget") or 25000)
    priorities = profile.get("priorities") or []
    style = profile.get("driving_style", "normal")

    seats = SEATS_NEEDED.get(household, 5)
    cargo = max((CARGO_NEEDED.get(c, 0) for c in cargo_answers), default=0)
    if "stroller" in cargo_answers and "dog" in cargo_answers:
        cargo += 120
    if household in ("large_family", "crew"):
        cargo = max(cargo, 550)

    # Which powertrains actually make sense for this life?
    fuel_fit: Dict[str, float] = {
        "petrol": 0.6, "diesel": 0.4, "hybrid": 0.7, "phev": 0.5, "electric": 0.4,
        "lpg": 0.5, "cng": 0.45,
    }
    if km >= 25000:
        fuel_fit["diesel"] = 1.0
        fuel_fit["hybrid"] = 0.75
        fuel_fit["petrol"] = 0.35
    elif km <= 8000:
        fuel_fit["diesel"] = 0.15   # DPF hates short, cold trips
        fuel_fit["petrol"] = 0.9
        fuel_fit["hybrid"] = 0.95
    if use == "city":
        fuel_fit["hybrid"] = 1.0
        fuel_fit["electric"] = max(fuel_fit["electric"], 0.8)
        fuel_fit["diesel"] = min(fuel_fit["diesel"], 0.25)
    if use == "highway":
        fuel_fit["diesel"] = max(fuel_fit["diesel"], 0.95)
        fuel_fit["electric"] = min(fuel_fit["electric"], 0.55)
    if parking == "garage_charger":
        fuel_fit["electric"] = 1.0
        fuel_fit["phev"] = 0.9
    elif parking in ("tight_street", "public"):
        fuel_fit["electric"] = min(fuel_fit["electric"], 0.3)
        fuel_fit["phev"] = min(fuel_fit["phev"], 0.4)
    if "eco" in priorities:
        fuel_fit["electric"] = min(1.0, fuel_fit["electric"] + 0.3)
        fuel_fit["hybrid"] = min(1.0, fuel_fit["hybrid"] + 0.2)
        fuel_fit["diesel"] = max(0.1, fuel_fit["diesel"] - 0.25)

    max_length = 5200
    if parking == "tight_street":
        max_length = 4400
    elif parking == "public":
        max_length = 4800

    clearance = 0
    awd_need = 0.0
    if terrain == "hills":
        awd_need = 0.3
    elif terrain == "snow":
        awd_need, clearance = 0.7, 160
    elif terrain == "gravel":
        awd_need, clearance = 0.8, 190
    elif terrain == "offroad":
        awd_need, clearance = 1.0, 220

    tow_need = {"no": 0, "light": 900, "heavy": 2000}[towing]

    power_target = 110
    if style == "dynamic":
        power_target = 200
    elif style == "calm":
        power_target = 95
    if "performance" in priorities:
        power_target = max(power_target, 230)
    if use == "highway" or km >= 25000:
        power_target = max(power_target, 140)
    if seats >= 6 or cargo >= 550:
        power_target = max(power_target, 130)

    # Weights: everything matters a little, priorities matter a lot.
    weights = {
        "practicality": 1.0, "powertrain": 1.0, "running_costs": 0.8, "reliability": 0.8,
        "comfort": 0.5, "performance": 0.4, "eco": 0.4, "safety": 0.6, "tech": 0.4,
        "terrain": 0.6 if terrain != "urban" else 0.2,
        "budget": 1.2,
    }
    for priority in priorities[:3]:
        weights[priority] = weights.get(priority, 0.5) + 1.3
    if "space" in priorities:
        weights["practicality"] += 1.0

    return {
        "seats": seats, "cargo_l": cargo, "annual_km": km, "fuel_fit": fuel_fit,
        "max_length_mm": max_length, "clearance_mm": clearance, "awd_need": awd_need,
        "tow_kg": tow_need, "power_target": power_target, "budget": budget,
        "weights": weights, "priorities": priorities, "terrain": terrain,
        "parking": parking, "use": use, "style": style, "cargo_answers": cargo_answers,
    }


# --------------------------------------------------------------------------------
# cost of ownership
# --------------------------------------------------------------------------------
def estimate_tco(listing: dict, annual_km: int, years: int = 3) -> Dict[str, int]:
    """Estimate what the car costs to keep, not just to buy."""
    fuel = listing["fuel"]
    price_per_unit = ENERGY_PRICES.get(fuel, 1.55)
    consumption = listing["consumption"]  # l/100km, or kWh/100km when electric
    energy_year = int(annual_km / 100 * consumption * price_per_unit)

    # Servicing scales with complexity and value, and drops for reliable brands.
    base_service = 320 + listing["price_eur"] * 0.0075
    base_service *= 1.35 if listing["fuel"] in ("phev",) else 1.0
    base_service *= 0.55 if listing["fuel"] == "electric" else 1.0
    base_service *= max(0.7, 1.5 - listing["reliability"] * 0.18)
    age = max(0, 2026 - listing["year"])
    base_service *= 1 + min(age, 15) * 0.045
    service_year = int(base_service)

    insurance_year = int(240 + listing["price_eur"] * 0.011 + listing["power_hp"] * 0.9)
    tax_year = int(max(30, listing["co2_g_km"] * 0.7)) if listing["fuel"] != "electric" else 0
    tyres_year = int(90 + listing["power_hp"] * 0.35)

    residual_rate = 0.13 if age <= 3 else 0.09 if age <= 8 else 0.06
    residual_rate -= (listing["reliability"] - 4.0) * 0.01
    value = listing["price_eur"]
    depreciation_total = 0
    for _ in range(years):
        loss = value * max(residual_rate, 0.03)
        depreciation_total += loss
        value -= loss

    annual = energy_year + service_year + insurance_year + tax_year + tyres_year
    return {
        "energy_year": energy_year,
        "service_year": service_year,
        "insurance_year": insurance_year,
        "tax_year": tax_year,
        "tyres_year": tyres_year,
        "running_year": annual,
        "depreciation_total": int(depreciation_total),
        "total_3y": int(annual * years + depreciation_total),
        "cost_per_km": round((annual * years + depreciation_total) / max(annual_km * years, 1), 2),
    }


# --------------------------------------------------------------------------------
# scoring
# --------------------------------------------------------------------------------
class Reason:
    __slots__ = ("text", "impact", "kind")

    def __init__(self, text: str, impact: float, kind: str) -> None:
        self.text = text
        self.impact = impact
        self.kind = kind  # "pro" | "con" | "note"

    def as_dict(self) -> Dict[str, Any]:
        return {"text": self.text, "impact": round(self.impact, 2), "kind": self.kind}


def score_listing(listing: dict, req: Dict[str, Any], tco_pool: Optional[Tuple[int, int]] = None) -> Dict[str, Any]:
    """Score one listing against the requirements, collecting reasons as we go."""
    reasons: List[Reason] = []
    parts: Dict[str, float] = {}
    weights = req["weights"]
    # Some shortfalls are not "a bit worse" -- a car that cannot seat the family or tow
    # the caravan cannot do the job at all, however good it is elsewhere. Those apply a
    # multiplicative gate at the end so no amount of comfort or economy outvotes them.
    gate = 1.0

    # --- budget -------------------------------------------------------------------
    budget = req["budget"]
    price = listing["price_eur"]
    if price <= budget * 0.75:
        budget_score = 1.0
        reasons.append(Reason(f"Znatno ispod budžeta ({price:,} € od {budget:,} €)".replace(",", "."), 1.0, "pro"))
    elif price <= budget:
        budget_score = 0.85 + 0.15 * (budget - price) / max(budget * 0.25, 1)
        reasons.append(Reason(f"Unutar budžeta ({price:,} €)".replace(",", "."), 0.6, "pro"))
    elif price <= budget * 1.12:
        budget_score = 0.4
        reasons.append(Reason(f"Malo iznad budžeta (+{price - budget:,} €)".replace(",", "."), -0.5, "con"))
    else:
        budget_score = 0.0
        reasons.append(Reason(f"Iznad budžeta za {price - budget:,} €".replace(",", "."), -1.0, "con"))
    parts["budget"] = budget_score

    # --- practicality: seats, cargo, size ----------------------------------------
    seats_needed = req["seats"]
    if listing["seats"] >= seats_needed:
        seat_score = 1.0
        if listing["seats"] >= seats_needed + 2:
            seat_score = 0.9  # more seats than needed costs space and money elsewhere
    else:
        deficit = seats_needed - listing["seats"]
        seat_score = max(0.0, 1 - deficit * 0.45)
        gate *= 0.55 ** deficit
        reasons.append(Reason(f"Samo {listing['seats']} sjedala, a trebaš {seats_needed}", -1.0, "con"))

    cargo_needed = req["cargo_l"]
    if cargo_needed:
        ratio = listing["cargo_l"] / cargo_needed
        cargo_score = min(1.0, ratio / 1.2)
        if ratio >= 1.3:
            labels = {"stroller": "kolica", "dog": "psa", "sports": "opremu", "tools": "alat", "luggage": "prtljagu"}
            what = ", ".join(labels[c] for c in req["cargo_answers"] if c in labels) or "teret"
            reasons.append(Reason(f"Prtljažnik od {listing['cargo_l']} l bez problema prima {what}", 0.7, "pro"))
        elif ratio < 0.85:
            reasons.append(Reason(f"Prtljažnik {listing['cargo_l']} l je tijesan za ono što prevoziš", -0.7, "con"))
    else:
        cargo_score = min(1.0, 0.5 + listing["cargo_l"] / 900)

    length = listing["length_mm"]
    if length <= req["max_length_mm"]:
        size_score = 1.0
        if req["parking"] == "tight_street" and length <= 4200:
            reasons.append(Reason(f"Dužina {length / 1000:.2f} m — lako za parkiranje u uskoj ulici", 0.6, "pro"))
    else:
        over = length - req["max_length_mm"]
        size_score = max(0.0, 1 - over / 700)
        reasons.append(Reason(f"Dug {length / 1000:.2f} m — naporan za tvoje parkirno mjesto", -0.6, "con"))

    parts["practicality"] = seat_score * 0.42 + cargo_score * 0.36 + size_score * 0.22

    # --- powertrain fit -----------------------------------------------------------
    fuel = listing["fuel"]
    fuel_score = req["fuel_fit"].get(fuel, 0.5)
    parts["powertrain"] = fuel_score
    fuel_labels = {"diesel": "Dizel", "petrol": "Benzin", "hybrid": "Hibrid",
                   "phev": "Plug-in hibrid", "electric": "Električni", "lpg": "LPG", "cng": "CNG"}
    label = fuel_labels.get(fuel, fuel)
    km = req["annual_km"]
    if fuel_score >= 0.9:
        why = {
            "diesel": f"isplati se pri {km:,} km godišnje".replace(",", "."),
            "hybrid": "idealan za tvoj tip vožnje",
            "electric": "imaš gdje puniti, a vozni profil odgovara",
            "petrol": "najmanje briga uz male kilometraže",
        }.get(fuel, "odgovara tvom profilu")
        reasons.append(Reason(f"{label} — {why}", 0.9, "pro"))
    elif fuel_score <= 0.3:
        why = {
            "diesel": f"kod {km:,} km godišnje i kratkih vožnji DPF filter radi probleme".replace(",", "."),
            "electric": "bez punjača kod kuće punjenje postaje svakodnevna gnjavaža",
            "phev": "bez punjača se vozi kao teži benzinac i gubi smisao",
            "petrol": f"pri {km:,} km godišnje gorivo postaje glavni trošak".replace(",", "."),
        }.get(fuel, "ne odgovara tvom profilu")
        reasons.append(Reason(f"{label} — {why}", -0.8, "con"))

    # --- terrain ------------------------------------------------------------------
    awd_need = req["awd_need"]
    is_awd = listing["drive"] == "awd"
    terrain_score = 1.0
    if awd_need > 0:
        if is_awd:
            terrain_score = 1.0
            terrain_label = {"snow": "zimske uvjete", "gravel": "makadam", "offroad": "off-road", "hills": "brdovit teren"}
            reasons.append(Reason(f"4x4 pogon — ono što ti treba za {terrain_label.get(req['terrain'], 'tvoj teren')}", 0.9 * awd_need, "pro"))
        else:
            terrain_score = 1 - awd_need * 0.75
            if awd_need >= 1.0:
                gate *= 0.55  # genuine off-road without AWD is not a compromise, it is a no
            if awd_need >= 0.7:
                reasons.append(Reason("Nema 4x4 pogona, a voziš po zahtjevnom terenu", -0.8, "con"))
    if req["clearance_mm"]:
        if listing["clearance_mm"] >= req["clearance_mm"]:
            terrain_score = min(1.0, terrain_score + 0.1)
        else:
            terrain_score *= 0.7
            reasons.append(Reason(f"Klirens {listing['clearance_mm']} mm je nizak za tvoj teren", -0.5, "con"))
    parts["terrain"] = max(0.0, terrain_score)

    # --- towing -------------------------------------------------------------------
    tow_need = req["tow_kg"]
    if tow_need:
        if listing["tow_kg"] >= tow_need:
            parts["practicality"] = min(1.0, parts["practicality"] + 0.05)
            reasons.append(Reason(f"Vuče do {listing['tow_kg']} kg — dovoljno za tvoju prikolicu", 0.7, "pro"))
        else:
            parts["practicality"] *= 0.65
            shortfall = listing["tow_kg"] / tow_need
            gate *= 0.3 if shortfall < 0.6 else 0.6
            note = "ne smije vući prikolicu" if listing["tow_kg"] == 0 else f"vuče samo {listing['tow_kg']} kg"
            reasons.append(Reason(f"Nedovoljna vučna masa — {note} (trebaš {tow_need} kg)", -1.0, "con"))

    # --- running costs ------------------------------------------------------------
    tco = estimate_tco(listing, req["annual_km"])
    if tco_pool:
        lo, hi = tco_pool
        cost_score = 1 - (tco["running_year"] - lo) / max(hi - lo, 1)
    else:
        cost_score = max(0.0, 1 - (tco["running_year"] - 1200) / 4500)
    parts["running_costs"] = max(0.0, min(1.0, cost_score))
    if "running_costs" in req["priorities"]:
        if cost_score >= 0.7:
            reasons.append(Reason(f"Trošak držanja oko {tco['running_year']:,} €/god — među povoljnijima".replace(",", "."), 0.8, "pro"))
        elif cost_score <= 0.3:
            reasons.append(Reason(f"Skup za držanje: ~{tco['running_year']:,} €/god".replace(",", "."), -0.8, "con"))

    # --- reliability, comfort, performance, eco, safety, tech ---------------------
    parts["reliability"] = max(0.0, min(1.0, (listing["reliability"] - 2.5) / 2.3))
    if listing["reliability"] >= 4.5 and "reliability" in req["priorities"]:
        reasons.append(Reason(f"{listing['make']} ovog tipa slovi kao vrlo pouzdan", 0.8, "pro"))
    elif listing["reliability"] <= 3.2:
        reasons.append(Reason("Model ima prosječno slabiju reputaciju po pouzdanosti", -0.5, "con"))

    equip = set(listing["equipment"])
    comfort_bits = {"Automatska klima", "Grijana sjedala", "Kožna sjedala", "Panorama krov",
                    "Adaptivni tempomat", "Električna vrata prtljažnika", "Bežično punjenje"}
    tech_bits = {"Navigacija", "Apple CarPlay", "Android Auto", "Head-up display",
                 "Digitalni kokpit", "Kamera 360°", "Matrix LED"}
    safety_bits = {"Sustav održavanja trake", "Asistent za mrtvi kut", "Parkirni senzori",
                   "Kamera unatrag", "Adaptivni tempomat", "Isofix", "Matrix LED", "LED svjetla"}

    parts["comfort"] = min(1.0, len(equip & comfort_bits) / 5 * 0.7 + (0.3 if listing["transmission"] == "automatic" else 0.0))
    parts["tech"] = min(1.0, len(equip & tech_bits) / 5)
    parts["safety"] = min(1.0, len(equip & safety_bits) / 6 * 0.75 + (2026 - listing["year"] <= 5) * 0.25)

    if listing["transmission"] == "automatic" and req["use"] in ("city", "commute"):
        reasons.append(Reason("Automatik — velika razlika u gradskim kolonama", 0.5, "pro"))
    if "Isofix" in equip and req["seats"] >= 5 and "stroller" in req["cargo_answers"]:
        reasons.append(Reason("Ima Isofix za dječje sjedalice", 0.5, "pro"))

    power_target = req["power_target"]
    ratio = listing["power_hp"] / power_target
    parts["performance"] = min(1.0, ratio / 1.15) if ratio < 1.15 else max(0.55, 1 - (ratio - 1.15) * 0.25)
    if ratio < 0.7:
        reasons.append(Reason(f"{listing['power_hp']} KS je slabo za tvoj način vožnje", -0.6, "con"))
    elif "performance" in req["priorities"] and ratio >= 1.0:
        reasons.append(Reason(f"{listing['power_hp']} KS — ima snage koliko tražiš", 0.7, "pro"))

    if listing["fuel"] == "electric":
        parts["eco"] = 1.0
    else:
        parts["eco"] = max(0.0, min(1.0, 1 - (listing["co2_g_km"] - 80) / 180))
    if "eco" in req["priorities"] and listing["fuel"] in ("electric", "phev", "hybrid"):
        reasons.append(Reason(f"{fuel_labels[listing['fuel']]} — najniža emisija u tvom izboru", 0.7, "pro"))

    # --- condition signals (not weighted dimensions, just nudges) ----------------
    nudge = 0.0
    if listing["accident_free"]:
        nudge += 0.02
    else:
        nudge -= 0.05
        reasons.append(Reason("Prijavljena šteta u povijesti vozila", -0.4, "con"))
    if listing["service_history"]:
        nudge += 0.03
    else:
        nudge -= 0.04
        reasons.append(Reason("Nema servisne knjige", -0.4, "con"))
    if listing["owners"] == 1 and listing["condition"] == "used":
        nudge += 0.02
        reasons.append(Reason("Prvi vlasnik", 0.3, "pro"))
    if listing["warranty_months"]:
        nudge += 0.02
        reasons.append(Reason(f"Jamstvo još {listing['warranty_months']} mj.", 0.4, "pro"))
    expected_km = max(2026 - listing["year"], 1) * 15000
    if listing["mileage_km"] > expected_km * 1.4:
        nudge -= 0.04
        reasons.append(Reason(f"Visoka kilometraža za godište ({listing['mileage_km']:,} km)".replace(",", "."), -0.5, "con"))
    elif listing["mileage_km"] < expected_km * 0.6 and listing["condition"] == "used":
        nudge += 0.03
        reasons.append(Reason(f"Niska kilometraža za godište ({listing['mileage_km']:,} km)".replace(",", "."), 0.5, "pro"))

    total_weight = sum(weights.get(key, 0.5) for key in parts)
    weighted = sum(parts[key] * weights.get(key, 0.5) for key in parts)
    score = ((weighted / max(total_weight, 0.001)) + nudge) * gate
    score = max(0.0, min(1.0, score))

    reasons.sort(key=lambda r: -abs(r.impact))
    return {
        "listing_id": listing["id"],
        "score": int(round(score * 100)),
        "breakdown": {key: int(round(value * 100)) for key, value in sorted(parts.items())},
        "reasons": [r.as_dict() for r in reasons[:7]],
        "pros": [r.as_dict() for r in reasons if r.kind == "pro"][:4],
        "cons": [r.as_dict() for r in reasons if r.kind == "con"][:4],
        "tco": tco,
    }


def recommend(listings: List[dict], profile: Dict[str, Any], limit: int = 12) -> Dict[str, Any]:
    """Score the whole inventory against a profile and return the best matches."""
    req = build_requirements(profile)

    # Cost scores are relative to what is actually on the market for this profile.
    candidates = [l for l in listings if l["price_eur"] <= req["budget"] * 1.25] or listings
    running = [estimate_tco(l, req["annual_km"])["running_year"] for l in candidates]
    tco_pool = (min(running), max(running)) if running else None

    scored = [score_listing(l, req, tco_pool) for l in candidates]
    by_id = {l["id"]: l for l in listings}
    scored.sort(key=lambda s: -s["score"])

    top = []
    seen_models = {}
    for entry in scored:
        listing = by_id[entry["listing_id"]]
        key = (listing["make"], listing["model"])
        # Keep the page varied: at most two of any one model in the top list.
        if seen_models.get(key, 0) >= 2:
            continue
        seen_models[key] = seen_models.get(key, 0) + 1
        top.append({**entry, "listing": listing})
        if len(top) >= limit:
            break

    return {
        "profile": profile,
        "requirements": {
            "seats": req["seats"], "cargo_l": req["cargo_l"], "annual_km": req["annual_km"],
            "max_length_mm": req["max_length_mm"], "clearance_mm": req["clearance_mm"],
            "tow_kg": req["tow_kg"], "power_target": req["power_target"], "budget": req["budget"],
            "awd_need": round(req["awd_need"], 2),
            "preferred_fuels": [f for f, v in sorted(req["fuel_fit"].items(), key=lambda kv: -kv[1]) if v >= 0.7],
            "avoid_fuels": [f for f, v in req["fuel_fit"].items() if v <= 0.3],
        },
        "summary": summarise(req),
        "matches": top,
        "considered": len(candidates),
    }


def summarise(req: Dict[str, Any]) -> str:
    """One human sentence describing what the wizard concluded."""
    bits = [f"najmanje {req['seats']} sjedala"]
    if req["cargo_l"]:
        bits.append(f"najmanje {req['cargo_l']} l prtljažnika")
    preferred = [f for f, v in sorted(req["fuel_fit"].items(), key=lambda kv: -kv[1]) if v >= 0.9]
    labels = {"diesel": "dizel", "petrol": "benzin", "hybrid": "hibrid",
              "phev": "plug-in hibrid", "electric": "električni", "lpg": "LPG", "cng": "CNG"}
    if preferred:
        bits.append("pogon: " + " ili ".join(labels.get(f, f) for f in preferred[:2]))
    if req["awd_need"] >= 0.7:
        bits.append("4x4")
    if req["tow_kg"]:
        bits.append(f"vuča do {req['tow_kg']} kg")
    if req["max_length_mm"] <= 4400:
        bits.append("kompaktne dimenzije")
    bits.append(f"budžet do {req['budget']:,} €".replace(",", "."))
    return "Tražimo: " + ", ".join(bits) + "."
