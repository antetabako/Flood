"""End-to-end tests against the HTTP surface."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from marketplace.app import app

DATA = Path(__file__).parent.parent / "data" / "listings.json"
pytestmark = pytest.mark.skipif(not DATA.exists(), reason="run `python -m marketplace.seed` first")


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    body = client.get("/health").json()
    assert body["status"] == "ok" and body["listings"] > 0


def test_meta_covers_the_filter_rail(client):
    meta = client.get("/api/meta").json()
    assert meta["counts"]["listings"] > 0
    assert meta["makes"] and meta["body_types"] and meta["fuels"] and meta["cities"]
    assert meta["ranges"]["price"][0] < meta["ranges"]["price"][1]


def test_search_returns_chips_and_facets(client):
    body = client.get("/api/listings", params={"q": "dizel karavan do 20000 eur"}).json()
    assert body["total"] > 0
    assert {c["label"] for c in body["understood"]["chips"]} >= {"Dizel", "Karavan"}
    assert body["facets"]["make"]


def test_repeated_query_params_become_lists(client):
    body = client.get("/api/listings?make=BMW&make=Audi&limit=50").json()
    assert body["total"] > 0
    assert {l["make"] for l in body["results"]} <= {"BMW", "Audi"}


def test_parse_endpoint_explains_without_searching(client):
    body = client.get("/api/parse", params={"q": "suv 4x4 do 30000 eur"}).json()
    assert body["filters"]["price_max"] == 30000
    assert "results" not in body


def test_listing_detail(client):
    listing_id = client.get("/api/listings?limit=1").json()["results"][0]["id"]
    body = client.get(f"/api/listings/{listing_id}").json()
    assert body["listing"]["id"] == listing_id
    assert body["tco"]["running_year"] > 0
    assert isinstance(body["similar"], list)


def test_missing_listing_is_404(client):
    assert client.get("/api/listings/NOPE").status_code == 404


def test_image_endpoint_serves_svg(client):
    listing_id = client.get("/api/listings?limit=1").json()["results"][0]["id"]
    response = client.get(f"/api/listings/{listing_id}/image.svg")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("image/svg+xml")
    assert response.text.startswith("<svg")


def test_wizard_schema_matches_what_recommend_accepts(client):
    steps = client.get("/api/wizard").json()["steps"]
    profile = {}
    for step in steps:
        first = step["options"][0]["value"]
        profile[step["id"]] = [first] if step["type"] == "multi" else first
    response = client.post("/api/wizard/recommend", json={**profile, "limit": 5})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["matches"] and body["summary"]


def test_recommendations_carry_reasons(client):
    body = client.post("/api/wizard/recommend", json={
        "household": "large_family", "primary_use": "highway", "annual_km": "25_40k",
        "parking": "driveway", "cargo": ["luggage"], "terrain": "snow", "towing": "light",
        "budget": 40000, "priorities": ["reliability", "safety"], "driving_style": "calm",
        "limit": 5,
    }).json()
    assert body["matches"]
    for match in body["matches"]:
        assert match["reasons"] and match["tco"]["total_3y"] > 0
        assert match["listing"]["seats"] >= 6


def test_compare_needs_at_least_two(client):
    listing_id = client.get("/api/listings?limit=1").json()["results"][0]["id"]
    assert client.post("/api/compare", json={"ids": [listing_id]}).status_code == 422


def test_compare(client):
    ids = [l["id"] for l in client.get("/api/listings?limit=3").json()["results"]]
    body = client.post("/api/compare", json={"ids": ids, "annual_km": 20000}).json()
    assert len(body["listings"]) == 3
    assert set(body["tco"]) == set(ids)


def test_suggest(client):
    body = client.get("/api/suggest", params={"q": "gol"}).json()
    assert any("Golf" in s["text"] for s in body["suggestions"])


def test_bad_vin_is_rejected_before_the_network(client):
    assert client.get("/api/vin/TOOSHORT").status_code == 400


def test_frontend_is_served(client):
    response = client.get("/")
    assert response.status_code == 200 and "AutoMatch" in response.text
