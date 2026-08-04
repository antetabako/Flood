"""FastAPI application for the car marketplace."""

from __future__ import annotations

import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import catalog, lifestyle, search, seed, vehicle_images

BASE_DIR = Path(__file__).parent
DATA_FILE = BASE_DIR / "data" / "listings.json"
STATIC_DIR = BASE_DIR / "static"

_DB: Dict[str, Any] = {"listings": [], "meta": {}}


def load_listings() -> List[dict]:
    if not _DB["listings"]:
        if not DATA_FILE.exists():
            raise HTTPException(503, "Demo podaci nisu generirani. Pokreni: python -m marketplace.seed")
        payload = json.loads(DATA_FILE.read_text(encoding="utf-8"))
        _DB["listings"] = payload["listings"]
        _DB["meta"] = {k: v for k, v in payload.items() if k != "listings"}
    return _DB["listings"]


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        load_listings()
        print(f"Loaded {len(_DB['listings'])} listings from {DATA_FILE}")
    except HTTPException as exc:
        print(f"WARNING: {exc.detail}")
    yield


app = FastAPI(
    title="Marketplace API",
    version="1.0.0",
    description=(
        "Car marketplace combining conversational search with classifieds-grade "
        "structured data, plus lifestyle-based vehicle matching."
    ),
    lifespan=lifespan,
)


# --------------------------------------------------------------------------------
# models
# --------------------------------------------------------------------------------
class SearchRequest(BaseModel):
    q: str = ""
    make: Optional[List[str]] = None
    model: Optional[List[str]] = None
    body_type: Optional[List[str]] = None
    fuel: Optional[List[str]] = None
    equipment: Optional[List[str]] = None
    transmission: Optional[str] = None
    drive: Optional[str] = None
    condition: Optional[str] = None
    seller_type: Optional[str] = None
    price_min: Optional[int] = None
    price_max: Optional[int] = None
    year_min: Optional[int] = None
    year_max: Optional[int] = None
    mileage_max: Optional[int] = None
    power_min: Optional[int] = None
    seats_min: Optional[int] = None
    near: Optional[str] = None
    radius_km: Optional[int] = None
    accident_free: Optional[bool] = None
    service_history: Optional[bool] = None
    sort: str = "relevance"
    limit: int = Field(24, ge=1, le=100)
    offset: int = Field(0, ge=0)


class WizardProfile(BaseModel):
    household: str = "couple"
    primary_use: str = "mixed"
    annual_km: str = "8_15k"
    parking: str = "public"
    cargo: List[str] = Field(default_factory=lambda: ["none"])
    terrain: str = "urban"
    towing: str = "no"
    budget: int = 25000
    priorities: List[str] = Field(default_factory=list)
    driving_style: str = "normal"
    limit: int = Field(12, ge=1, le=50)


class CompareRequest(BaseModel):
    ids: List[str] = Field(..., min_length=2, max_length=4)
    annual_km: int = 15000


# --------------------------------------------------------------------------------
# endpoints
# --------------------------------------------------------------------------------
@app.get("/api/meta", tags=["meta"])
def get_meta() -> dict:
    """Everything the UI needs to render filters: vocabularies, labels, ranges."""
    listings = load_listings()
    prices = sorted(l["price_eur"] for l in listings)
    years = sorted(l["year"] for l in listings)
    return {
        "dataset": _DB["meta"],
        "counts": {
            "listings": len(listings),
            "makes": len({l["make"] for l in listings}),
            "models": len({l["model"] for l in listings}),
            "dealers": len({l["seller"]["name"] for l in listings if l["seller"]["type"] == "dealer"}),
        },
        "makes": sorted({l["make"] for l in listings}),
        "models_by_make": {
            make: sorted({l["model"] for l in listings if l["make"] == make})
            for make in sorted({l["make"] for l in listings})
        },
        "body_types": [{"value": b, "label": catalog.BODY_LABELS[b]} for b in catalog.BODY_TYPES],
        "fuels": [{"value": f, "label": catalog.FUEL_LABELS[f]} for f in catalog.FUEL_TYPES],
        "equipment": catalog.EQUIPMENT,
        "cities": [{"name": c[0], "country": c[1], "lat": c[2], "lon": c[3]} for c in catalog.CITIES],
        "colours": [p[0] for p in vehicle_images.PAINTS],
        "ranges": {
            "price": [prices[0], prices[-1]],
            "year": [years[0], years[-1]],
            "mileage": [0, max(l["mileage_km"] for l in listings)],
        },
        "sorts": list(search.SORTS.keys()),
        "energy_prices": lifestyle.ENERGY_PRICES,
    }


@app.get("/api/listings", tags=["search"])
def get_listings(
    q: str = "",
    make: Optional[List[str]] = Query(None),
    body_type: Optional[List[str]] = Query(None),
    fuel: Optional[List[str]] = Query(None),
    equipment: Optional[List[str]] = Query(None),
    transmission: Optional[str] = None,
    drive: Optional[str] = None,
    condition: Optional[str] = None,
    seller_type: Optional[str] = None,
    price_min: Optional[int] = None,
    price_max: Optional[int] = None,
    year_min: Optional[int] = None,
    year_max: Optional[int] = None,
    mileage_max: Optional[int] = None,
    power_min: Optional[int] = None,
    seats_min: Optional[int] = None,
    near: Optional[str] = None,
    radius_km: Optional[int] = None,
    sort: str = "relevance",
    limit: int = Query(24, ge=1, le=100),
    offset: int = Query(0, ge=0),
) -> dict:
    """Search listings. `q` accepts free text; explicit params override what it parses."""
    filters = {
        "make": make, "body_type": body_type, "fuel": fuel, "equipment": equipment,
        "transmission": transmission, "drive": drive, "condition": condition,
        "seller_type": seller_type, "price_min": price_min, "price_max": price_max,
        "year_min": year_min, "year_max": year_max, "mileage_max": mileage_max,
        "power_min": power_min, "seats_min": seats_min, "near": near, "radius_km": radius_km,
    }
    return search.search(load_listings(), q, filters, sort, limit, offset)


@app.post("/api/search", tags=["search"])
def post_search(req: SearchRequest) -> dict:
    payload = req.model_dump(exclude_none=True)
    query = payload.pop("q", "")
    sort = payload.pop("sort", "relevance")
    limit = payload.pop("limit", 24)
    offset = payload.pop("offset", 0)
    return search.search(load_listings(), query, payload, sort, limit, offset)


@app.get("/api/parse", tags=["search"])
def parse_only(q: str) -> dict:
    """Show how a free-text query is interpreted, without running it.

    Exposed on its own because the transparency *is* the feature -- the UI renders
    these chips so the user can see and correct the interpretation.
    """
    return search.parse_query(q).to_dict()


@app.get("/api/suggest", tags=["search"])
def get_suggest(q: str, limit: int = 8) -> dict:
    return {"suggestions": search.suggest(load_listings(), q, limit)}


@app.get("/api/listings/{listing_id}", tags=["listings"])
def get_listing(listing_id: str, annual_km: int = 15000) -> dict:
    listings = load_listings()
    listing = next((l for l in listings if l["id"] == listing_id), None)
    if not listing:
        raise HTTPException(404, f"Oglas {listing_id} ne postoji")

    # "Similar" = same body type and segment, closest on price.
    similar = [
        l for l in listings
        if l["id"] != listing_id and l["body_type"] == listing["body_type"]
        and abs(l["price_eur"] - listing["price_eur"]) < listing["price_eur"] * 0.35
    ]
    similar.sort(key=lambda l: abs(l["price_eur"] - listing["price_eur"]))

    # Price context against comparable cars actually on the market.
    peers = [
        l["price_eur"] for l in listings
        if l["make"] == listing["make"] and l["model"] == listing["model"]
        and abs(l["year"] - listing["year"]) <= 2
    ]
    peers.sort()
    verdict = None
    if len(peers) >= 4:
        median = peers[len(peers) // 2]
        delta = (listing["price_eur"] - median) / median
        verdict = {
            "median": median, "sample": len(peers),
            "delta_pct": round(delta * 100),
            "label": "povoljno" if delta < -0.08 else "skupo" if delta > 0.08 else "u rangu tržišta",
        }

    return {
        "listing": listing,
        "tco": lifestyle.estimate_tco(listing, annual_km),
        "price_check": verdict,
        "similar": similar[:6],
    }


@app.get("/api/listings/{listing_id}/image.svg", tags=["listings"], include_in_schema=False)
def listing_image(listing_id: str, angle: int = 0):
    """Render the listing's vehicle image. Deterministic, so it caches well."""
    listing = next((l for l in load_listings() if l["id"] == listing_id), None)
    if not listing:
        raise HTTPException(404, f"Oglas {listing_id} ne postoji")
    # No caption: the card already carries the title, and text here collides with the
    # condition badges overlaid on top of the image.
    svg = vehicle_images.render_svg(listing_id, listing["body_type"], listing["colour"])
    return Response(
        content=svg,
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/wizard", tags=["wizard"])
def get_wizard() -> dict:
    """The wizard's question schema, so the UI stays a thin renderer."""
    return {"steps": lifestyle.WIZARD}


@app.post("/api/wizard/recommend", tags=["wizard"])
def post_recommend(profile: WizardProfile) -> dict:
    data = profile.model_dump()
    limit = data.pop("limit", 12)
    return lifestyle.recommend(load_listings(), data, limit)


@app.post("/api/compare", tags=["listings"])
def post_compare(req: CompareRequest) -> dict:
    listings = load_listings()
    by_id = {l["id"]: l for l in listings}
    missing = [i for i in req.ids if i not in by_id]
    if missing:
        raise HTTPException(404, f"Nepoznati oglasi: {', '.join(missing)}")
    picked = [by_id[i] for i in req.ids]
    return {
        "listings": picked,
        "tco": {l["id"]: lifestyle.estimate_tco(l, req.annual_km) for l in picked},
        "annual_km": req.annual_km,
    }


@app.get("/api/vin/{vin}", tags=["meta"])
def decode_vin(vin: str) -> dict:
    """Decode a VIN through NHTSA vPIC. Requires outbound network access."""
    if len(vin) != 17:
        raise HTTPException(400, "VIN mora imati 17 znakova")
    decoded = seed.vpic_decode_vin(vin)
    if not decoded:
        raise HTTPException(
            502, "vPIC servis nije dostupan iz ovog okruženja (ili VIN nije prepoznat)"
        )
    return {"vin": vin, "decoded": decoded, "source": "NHTSA vPIC"}


@app.get("/health", tags=["meta"])
def health() -> dict:
    return {"status": "ok", "listings": len(_DB["listings"])}


# --------------------------------------------------------------------------------
# frontend
# --------------------------------------------------------------------------------
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", include_in_schema=False)
def index():
    page = STATIC_DIR / "index.html"
    if not page.exists():
        return JSONResponse({"error": "frontend nije pronađen"}, status_code=404)
    return FileResponse(page)
