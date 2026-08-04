"""Tests for the parts that would silently rot: query parsing and match scoring."""

from __future__ import annotations

import json
import random
from pathlib import Path

import pytest

from marketplace import catalog, lifestyle, search, seed, vehicle_images

DATA = Path(__file__).parent.parent / "data" / "listings.json"


@pytest.fixture(scope="module")
def listings():
    if not DATA.exists():
        pytest.skip("run `python -m marketplace.seed` first")
    return json.loads(DATA.read_text(encoding="utf-8"))["listings"]


# ------------------------------------------------------------------ parsing
@pytest.mark.parametrize("query,key,expected", [
    ("karavan do 15000 eur", "price_max", 15000),
    ("auto do 15.000 eur", "price_max", 15000),
    ("auto do 15000eur", "price_max", 15000),
    ("bmw preko 20000 eur", "price_min", 20000),
    ("od 5000 do 12000 eur", "price_min", 5000),
    ("od 5000 do 12000 eur", "price_max", 12000),
    ("golf do 150000 km", "mileage_max", 150000),
    ("golf do 150 tis km", "mileage_max", 150000),
    ("audi od 2018", "year_min", 2018),
    ("audi 2018+", "year_min", 2018),
    ("suv preko 200 ks", "power_min", 200),
    ("kombi 7 sjedala", "seats_min", 7),
])
def test_numeric_extraction(query, key, expected):
    assert search.parse_query(query).filters.get(key) == expected


def test_year_is_not_mistaken_for_price():
    """'do 2018' is a model year -- a €2018 car is not what anyone means."""
    parsed = search.parse_query("golf do 2018")
    assert parsed.filters.get("year_max") == 2018
    assert "price_max" not in parsed.filters


@pytest.mark.parametrize("query,key,expected", [
    ("dizel", "fuel", ["diesel"]),
    ("benzinac", "fuel", ["petrol"]),
    ("elektricni", "fuel", ["electric"]),
    ("električni", "fuel", ["electric"]),
    ("struja", "fuel", ["electric"]),
    ("karavan", "body_type", ["estate"]),
    ("kombi", "body_type", ["estate"]),
    ("terenac", "body_type", ["suv"]),
    ("kabriolet", "body_type", ["convertible"]),
])
def test_vocabulary(query, key, expected):
    assert search.parse_query(query).filters.get(key) == expected


def test_accent_folding():
    """Nobody types diacritics into a search box."""
    with_accents = search.parse_query("škoda električni")
    without = search.parse_query("skoda elektricni")
    assert with_accents.filters == without.filters
    assert without.filters["make"] == ["Škoda"]


@pytest.mark.parametrize("alias,make", [
    ("vw golf", "Volkswagen"), ("mercedes", "Mercedes-Benz"),
    ("bmw", "BMW"), ("skoda", "Škoda"),
])
def test_make_aliases(alias, make):
    assert make in search.parse_query(alias).filters.get("make", [])


def test_model_match_consumes_make():
    """'skoda octavia combi' must not leave 'skoda' behind as a stray keyword."""
    parsed = search.parse_query("skoda octavia combi 2019")
    assert parsed.filters["model"] == ["Octavia Combi"]
    assert parsed.filters["make"] == ["Škoda"]
    assert parsed.keywords == []


def test_fragments_do_not_leak_into_keywords():
    parsed = search.parse_query("auto s panorama krovom")
    assert "Panorama krov" in parsed.filters["equipment"]
    assert parsed.keywords == []


def test_soft_qualifiers_do_not_become_filters():
    """Vague words reorder results; they must never empty the page."""
    parsed = search.parse_query("jeftin pouzdan obiteljski auto")
    assert set(parsed.soft) == {"cheap", "reliable", "family"}
    assert parsed.filters == {}


def test_full_sentence():
    parsed = search.parse_query("bmw karavan do 15000 eur dizel automatik od 2015 blizu zagreba")
    assert parsed.filters["make"] == ["BMW"]
    assert parsed.filters["body_type"] == ["estate"]
    assert parsed.filters["fuel"] == ["diesel"]
    assert parsed.filters["transmission"] == "automatic"
    assert parsed.filters["price_max"] == 15000
    assert parsed.filters["year_min"] == 2015
    assert parsed.filters["near"] == "Zagreb"


def test_empty_query_is_harmless():
    parsed = search.parse_query("")
    assert parsed.filters == {} and parsed.chips == []


# ------------------------------------------------------------------ filtering
def test_filters_are_actually_applied(listings):
    result = search.search(listings, "dizel karavan do 20000 eur", limit=100)
    for listing in result["results"]:
        assert listing["fuel"] == "diesel"
        assert listing["body_type"] == "estate"
        assert listing["price_eur"] <= 20000


def test_explicit_filters_override_parsed_text(listings):
    result = search.search(listings, "benzin", {"fuel": ["diesel"]}, limit=20)
    assert all(l["fuel"] == "diesel" for l in result["results"])


def test_radius_is_respected(listings):
    result = search.search(listings, "", {"near": "Zagreb", "radius_km": 50}, limit=100)
    assert result["total"] > 0
    cities = {l["seller"]["city"] for l in result["results"]}
    assert cities <= {"Zagreb", "Ljubljana", "Maribor"}  # everything else is further out


def test_equipment_filter_requires_all(listings):
    wanted = ["Vučna kuka", "Navigacija"]
    result = search.search(listings, "", {"equipment": wanted}, limit=50)
    for listing in result["results"]:
        assert set(wanted) <= set(listing["equipment"])


def test_pagination_does_not_repeat(listings):
    first = search.search(listings, "", limit=10, offset=0)["results"]
    second = search.search(listings, "", limit=10, offset=10)["results"]
    assert not ({l["id"] for l in first} & {l["id"] for l in second})


def test_sorting(listings):
    prices = [l["price_eur"] for l in search.search(listings, "", sort="price_asc", limit=30)["results"]]
    assert prices == sorted(prices)
    years = [l["year"] for l in search.search(listings, "", sort="year_desc", limit=30)["results"]]
    assert years == sorted(years, reverse=True)


def test_default_feed_is_diverse(listings):
    """An empty search must not return eight of the same model in a row."""
    results = search.search(listings, "", limit=12)["results"]
    models = [(l["make"], l["model"]) for l in results]
    assert len(set(models)) >= 8


# ------------------------------------------------------------------ relaxation
def test_impossible_search_suggests_what_to_drop(listings):
    impossible = {
        "make": ["Porsche"], "body_type": ["van"], "fuel": ["electric"],
        "price_max": 5000, "near": "Osijek", "radius_km": 20,
    }
    result = search.search(listings, "", impossible, limit=10)
    assert result["total"] == 0
    assert result["relaxations"], "a dead-end search must explain which filter is binding"
    assert result["fallback"] and result["fallback"]["total"] > 0
    for option in result["relaxations"]:
        assert option["total"] > 0


def test_contradictory_search_still_offers_a_way_out(listings):
    """An electric Porsche van under €5.000 exists nowhere -- give ground until it does."""
    result = search.search(listings, "porsche kombi elektricni do 5000 eur", limit=5)
    assert result["total"] == 0
    assert result["fallback"]["total"] > 0
    # The rail must describe what is on screen, not the empty strict result set.
    assert sum(result["facets"]["make"].values()) == result["fallback"]["total"]


def test_relaxation_only_reported_when_it_helps(listings):
    result = search.search(listings, "dizel", limit=5)
    assert result["total"] > 0
    assert result["relaxations"] == [] and result["fallback"] is None


# ------------------------------------------------------------------ lifestyle
def _profile(**overrides):
    base = dict(
        household="small_family", primary_use="mixed", annual_km="8_15k",
        parking="public", cargo=["none"], terrain="urban", towing="no",
        budget=30000, priorities=[], driving_style="normal",
    )
    base.update(overrides)
    return base


def test_high_mileage_prefers_diesel():
    req = lifestyle.build_requirements(_profile(annual_km="over_40k"))
    assert req["fuel_fit"]["diesel"] > req["fuel_fit"]["petrol"]


def test_low_mileage_city_driving_penalises_diesel():
    """Short cold trips clog a DPF -- the classic wrong-car-for-the-job mistake."""
    req = lifestyle.build_requirements(_profile(annual_km="under_8k", primary_use="city"))
    assert req["fuel_fit"]["diesel"] <= 0.3
    assert req["fuel_fit"]["hybrid"] >= 0.9


def test_electric_needs_somewhere_to_charge():
    with_charger = lifestyle.build_requirements(_profile(parking="garage_charger"))
    without = lifestyle.build_requirements(_profile(parking="tight_street"))
    assert with_charger["fuel_fit"]["electric"] == 1.0
    assert without["fuel_fit"]["electric"] <= 0.3


def test_tight_street_limits_length():
    req = lifestyle.build_requirements(_profile(parking="tight_street"))
    assert req["max_length_mm"] <= 4400


def test_terrain_drives_awd_and_clearance():
    urban = lifestyle.build_requirements(_profile(terrain="urban"))
    offroad = lifestyle.build_requirements(_profile(terrain="offroad"))
    assert urban["awd_need"] == 0
    assert offroad["awd_need"] == 1.0 and offroad["clearance_mm"] >= 220


def test_recommendations_respect_seat_count(listings):
    result = lifestyle.recommend(listings, _profile(household="crew", budget=60000), limit=8)
    assert result["matches"]
    for match in result["matches"]:
        assert match["listing"]["seats"] >= 7, "a 7-seat need cannot be met by a 5-seater"


def test_recommendations_respect_towing(listings):
    """Regression: a 750 kg tow rating once ranked second for a 2000 kg requirement."""
    result = lifestyle.recommend(listings, _profile(towing="heavy", budget=45000), limit=8)
    assert result["matches"]
    for match in result["matches"]:
        assert match["listing"]["tow_kg"] >= 2000


def test_recommendations_stay_within_budget(listings):
    result = lifestyle.recommend(listings, _profile(budget=12000), limit=10)
    for match in result["matches"]:
        assert match["listing"]["price_eur"] <= 12000 * 1.25


def test_every_match_explains_itself(listings):
    result = lifestyle.recommend(listings, _profile(priorities=["running_costs"]), limit=6)
    for match in result["matches"]:
        assert match["reasons"], "a score with no reasons is just a magic number"
        assert 0 <= match["score"] <= 100
        assert all(r["kind"] in ("pro", "con", "note") for r in match["reasons"])


def test_results_are_not_all_the_same_model(listings):
    result = lifestyle.recommend(listings, _profile(), limit=10)
    models = [(m["listing"]["make"], m["listing"]["model"]) for m in result["matches"]]
    assert all(models.count(m) <= 2 for m in models)


def test_profile_changes_the_answer(listings):
    city = lifestyle.recommend(listings, _profile(
        household="solo", primary_use="city", parking="tight_street", budget=15000), limit=5)
    family = lifestyle.recommend(listings, _profile(
        household="large_family", cargo=["stroller", "luggage"], budget=45000), limit=5)
    city_ids = {m["listing"]["id"] for m in city["matches"]}
    family_ids = {m["listing"]["id"] for m in family["matches"]}
    assert not (city_ids & family_ids), "different lives should not get identical answers"


# ------------------------------------------------------------------ TCO
def test_tco_components_sum_correctly(listings):
    listing = listings[0]
    tco = lifestyle.estimate_tco(listing, 15000)
    assert tco["running_year"] == (
        tco["energy_year"] + tco["service_year"] + tco["insurance_year"]
        + tco["tax_year"] + tco["tyres_year"]
    )
    assert tco["total_3y"] > tco["running_year"]


def test_more_driving_costs_more(listings):
    listing = next(l for l in listings if l["fuel"] != "electric")
    assert lifestyle.estimate_tco(listing, 40000)["energy_year"] > \
           lifestyle.estimate_tco(listing, 5000)["energy_year"]


def test_electric_pays_no_road_tax(listings):
    ev = next(l for l in listings if l["fuel"] == "electric")
    assert lifestyle.estimate_tco(ev, 15000)["tax_year"] == 0


# ------------------------------------------------------------------ data + images
def test_seed_is_reproducible():
    a = seed.build_listing(1, random.Random(7), {})
    b = seed.build_listing(1, random.Random(7), {})
    assert a == b


def test_listings_are_internally_consistent(listings):
    for listing in listings:
        assert listing["price_eur"] > 0
        assert 1990 <= listing["year"] <= seed.CURRENT_YEAR
        assert listing["fuel"] in catalog.FUEL_TYPES
        assert listing["body_type"] in catalog.BODY_TYPES
        assert listing["power_kw"] == pytest.approx(listing["power_hp"] * 0.7355, abs=1)
        if listing["fuel"] == "electric":
            assert listing["co2_g_km"] == 0 and listing["battery_kwh"]
        if listing["condition"] == "new":
            assert listing["mileage_km"] < 100


def test_every_body_type_renders():
    for body in catalog.BODY_TYPES:
        svg = vehicle_images.render_svg("L00001", body, "Plava")
        assert svg.startswith("<svg") and svg.rstrip().endswith("</svg>")


def test_unknown_body_type_falls_back():
    assert vehicle_images.normalise_body("spaceship") == "hatchback"
    assert vehicle_images.normalise_body("Kombi") == "estate"
