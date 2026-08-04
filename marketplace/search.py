"""Natural-language search over structured listings.

The idea the marketplace is built around: Facebook Marketplace lets you type "cheap
estate car near me" into one box and get something; AutoScout24 makes you fill in
fourteen dropdowns but actually understands what a car is. This module takes the one
box and turns it into the fourteen dropdowns -- *visibly*. Every phrase it recognises
becomes a chip the user can see and remove, so the search never silently guesses.

    "bmw karavan do 15000 eur dizel automatik od 2015 blizu zagreba"

becomes make=BMW, body=estate, price<=15000, fuel=diesel, transmission=automatic,
year>=2015, near=Zagreb -- and any words left over are used for free-text relevance
against the title, equipment and description.

Croatian, German and English phrasings are all accepted, because that is the language
mix of the market these listings come from.
"""

from __future__ import annotations

import math
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

from . import catalog

# --------------------------------------------------------------------------------
# vocabulary
# --------------------------------------------------------------------------------
FUEL_WORDS = {
    "diesel": "diesel", "dizel": "diesel", "tdi": "diesel", "cdi": "diesel", "hdi": "diesel",
    "petrol": "petrol", "benzin": "petrol", "benzinac": "petrol", "gasoline": "petrol", "tsi": "petrol",
    "hybrid": "hybrid", "hibrid": "hybrid", "hibridni": "hybrid",
    "phev": "phev", "plugin": "phev", "plug-in": "phev", "prikljucni": "phev",
    "electric": "electric", "elektricni": "electric", "elektro": "electric", "struja": "electric",
    "ev": "electric", "bev": "electric",
    "lpg": "lpg", "plin": "lpg", "autoplin": "lpg", "cng": "cng", "metan": "cng",
}

BODY_WORDS = {
    "hatchback": "hatchback", "hecbek": "hatchback", "petvrata": "hatchback",
    "sedan": "sedan", "limuzina": "sedan", "saloon": "sedan", "berlina": "sedan",
    "estate": "estate", "karavan": "estate", "kombi": "estate", "wagon": "estate",
    "touring": "estate", "avant": "estate", "variant": "estate", "sportwagon": "estate",
    "suv": "suv", "terenac": "suv", "terenko": "suv", "crossover": "suv", "gelandewagen": "suv",
    "coupe": "coupe", "kupe": "coupe",
    "convertible": "convertible", "kabriolet": "convertible", "kabrio": "convertible",
    "cabrio": "convertible", "roadster": "convertible", "spider": "convertible",
    "van": "van", "monovolumen": "van", "minivan": "van", "transporter": "van", "bus": "van",
    "pickup": "pickup", "pick-up": "pickup", "kamionet": "pickup",
}

TRANSMISSION_WORDS = {
    "automatik": "automatic", "automatic": "automatic", "automat": "automatic",
    "automatski": "automatic", "dsg": "automatic", "tiptronic": "automatic",
    "steptronic": "automatic", "s-tronic": "automatic", "stronic": "automatic",
    "manual": "manual", "rucni": "manual", "manualni": "manual", "schaltgetriebe": "manual",
    "manuelni": "manual", "6brzina": "manual",
}

DRIVE_WORDS = {
    "4x4": "awd", "awd": "awd", "quattro": "awd", "xdrive": "awd", "4motion": "awd",
    "4matic": "awd", "allrad": "awd", "pogonnasvecetiri": "awd", "sh-awd": "awd",
    "fwd": "fwd", "prednji": "fwd", "rwd": "rwd", "straznji": "rwd", "zadnji": "rwd",
}

CONDITION_WORDS = {
    "novo": "new", "novi": "new", "nov": "new", "new": "new", "neuwagen": "new",
    "rabljeno": "used", "rabljeni": "used", "polovni": "used", "used": "used",
    "gebraucht": "used", "korišteno": "used",
}

SELLER_WORDS = {
    "privatno": "private", "privatni": "private", "private": "private", "privat": "private",
    "diler": "dealer", "dealer": "dealer", "salon": "dealer", "trgovac": "dealer",
    "handler": "dealer", "autokuca": "dealer",
}

# Equipment phrases worth recognising -- these map onto entries in catalog.EQUIPMENT.
EQUIPMENT_WORDS = {
    "vucna kuka": "Vučna kuka", "kuka": "Vučna kuka", "anhangerkupplung": "Vučna kuka",
    "grijana sjedala": "Grijana sjedala", "grijanje sjedala": "Grijana sjedala",
    "panorama": "Panorama krov", "panoramski krov": "Panorama krov", "sunroof": "Panorama krov",
    "koza": "Kožna sjedala", "kozna sjedala": "Kožna sjedala", "leder": "Kožna sjedala",
    "navigacija": "Navigacija", "navi": "Navigacija", "gps": "Navigacija",
    "carplay": "Apple CarPlay", "apple carplay": "Apple CarPlay",
    "android auto": "Android Auto",
    "kamera": "Kamera unatrag", "parkirna kamera": "Kamera unatrag", "rikverc kamera": "Kamera unatrag",
    "senzori": "Parkirni senzori", "parking senzori": "Parkirni senzori",
    "tempomat": "Tempomat", "adaptivni tempomat": "Adaptivni tempomat",
    "led": "LED svjetla", "matrix": "Matrix LED",
    "isofix": "Isofix", "zimske gume": "Zimske gume", "servisna": "Servisna knjiga",
    "servisna knjiga": "Servisna knjiga", "head-up": "Head-up display", "hud": "Head-up display",
    "alu felge": "Alu felge", "felge": "Alu felge",
}

# Vague qualifiers Facebook-style search leans on. These become soft ranking boosts
# rather than hard filters -- "jeftin" should reorder results, not empty the page.
SOFT_WORDS = {
    "jeftin": "cheap", "jeftino": "cheap", "povoljno": "cheap", "povoljan": "cheap",
    "cheap": "cheap", "budget": "cheap", "gunstig": "cheap", "bezveze": "cheap",
    "malo km": "low_km", "malokm": "low_km", "malo kilometara": "low_km",
    "low mileage": "low_km", "wenig km": "low_km",
    "novije": "recent", "novijih": "recent", "recent": "recent", "mlado": "recent",
    "ekonomicno": "economical", "stedljivo": "economical", "economical": "economical",
    "stedljiv": "economical", "sparsam": "economical",
    "gradski": "city", "grad": "city", "gradsku": "city", "city": "city", "stadt": "city",
    "obiteljski": "family", "obitelj": "family", "family": "family", "familien": "family",
    "brz": "fast", "brzo": "fast", "sportski": "fast", "fast": "fast", "sport": "fast",
    "pouzdan": "reliable", "pouzdano": "reliable", "reliable": "reliable",
    "bogato opremljen": "loaded", "full oprema": "loaded", "loaded": "loaded", "full": "loaded",
}

STOPWORDS = {
    "i", "a", "u", "na", "za", "od", "do", "sa", "s", "je", "the", "and", "or", "with",
    "auto", "automobil", "car", "vozilo", "auta", "trazim", "trazi", "zelim", "kupujem",
    "ili", "kn", "eur", "eura", "euro", "€", "km", "kilometara", "godina", "god", "g",
    "ks", "hp", "kw", "der", "die", "das", "ein", "eine", "suche", "ist", "im", "am",
}

CITY_INDEX = {}
for _name, _cc, _lat, _lon in catalog.CITIES:
    CITY_INDEX[_name.lower()] = (_name, _cc, _lat, _lon)


def strip_accents(text: str) -> str:
    """Fold č/ć/š/ž/đ and ä/ö/ü so 'elektricni' matches 'električni'."""
    text = text.replace("đ", "dj").replace("Đ", "Dj").replace("ß", "ss")
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def norm(text: str) -> str:
    return strip_accents(text or "").lower().strip()


# --------------------------------------------------------------------------------
# number parsing
# --------------------------------------------------------------------------------
_NUM = r"(\d[\d\.\s,]*\d|\d)"


def _to_number(raw: str) -> Optional[float]:
    cleaned = raw.strip().lower().replace(" ", "")
    multiplier = 1.0
    if cleaned.endswith(("k", "tis", "tisuca", "tkm")):
        cleaned = re.sub(r"(k|tis|tisuca|tkm)$", "", cleaned)
        multiplier = 1000.0
    # 15.000 and 15,000 are thousands separators here; 15.5 is a decimal.
    if cleaned.count(".") == 1 and len(cleaned.split(".")[1]) <= 2 and multiplier > 1:
        pass  # 15.5k -> 15500
    else:
        cleaned = cleaned.replace(".", "").replace(",", "")
    try:
        return float(cleaned) * multiplier
    except ValueError:
        return None


class ParsedQuery:
    """A free-text query resolved into filters, chips and leftover keywords."""

    def __init__(self) -> None:
        self.filters: Dict[str, Any] = {}
        self.chips: List[Dict[str, str]] = []
        self.soft: List[str] = []
        self.keywords: List[str] = []
        self.consumed: List[Tuple[int, int]] = []

    def add(self, key: str, value: Any, label: str, span: Optional[Tuple[int, int]] = None) -> None:
        if key in ("make", "model", "fuel", "body_type", "equipment"):
            self.filters.setdefault(key, [])
            if value not in self.filters[key]:
                self.filters[key].append(value)
        else:
            self.filters[key] = value
        self.chips.append({"key": key, "value": str(value), "label": label})
        if span:
            self.consumed.append(span)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "filters": self.filters,
            "chips": self.chips,
            "soft": self.soft,
            "keywords": self.keywords,
        }


def parse_query(raw: str) -> ParsedQuery:
    """Turn a free-text query into structured filters plus explanatory chips."""
    parsed = ParsedQuery()
    if not raw or not raw.strip():
        return parsed

    text = norm(raw)
    working = text

    def consume(pattern: str, repl: str = " ") -> None:
        nonlocal working
        working = re.sub(pattern, repl, working)

    # --- mileage -----------------------------------------------------------------
    # Parsed before price: "do 150 tis km" and "do 15000 eur" open identically, and the
    # km unit is the only thing that tells them apart, so claim the km form first.
    m = re.search(rf"(?:do|under|max|maks|bis|ispod|manje od)?\s*{_NUM}\s*(?:tis\.?\s*)?km\b", working)
    if m:
        value = _to_number(m.group(1))
        if value:
            if value < 1000:  # "do 150 tis km"
                value *= 1000
            parsed.add("mileage_max", int(value), f"do {int(value):,} km".replace(",", "."))
            consume(re.escape(m.group(0)))

    # --- price ranges ------------------------------------------------------------
    # "od 5000 do 12000 eur" / "5000-12000 eur" / "izmedju 5 i 12k"
    m = re.search(rf"(?:od|from|between|izmedju|zwischen)\s*{_NUM}\s*(?:eur|€|e)?\s*(?:do|to|-|–|bis)\s*{_NUM}\s*(?:eur|€|e)\b", working)
    if not m:
        m = re.search(rf"{_NUM}\s*(?:-|–|do|bis|to)\s*{_NUM}\s*(?:eur|€)\b", working)
    if m:
        lo, hi = _to_number(m.group(1)), _to_number(m.group(2))
        if lo and hi:
            lo, hi = sorted((lo, hi))
            parsed.add("price_min", int(lo), f"od {int(lo):,} €".replace(",", "."))
            parsed.add("price_max", int(hi), f"do {int(hi):,} €".replace(",", "."))
            consume(re.escape(m.group(0)))

    if "price_max" not in parsed.filters:
        m = re.search(rf"(?:do|under|max|maks|bis|ispod|manje od)\s*{_NUM}\s*(?:eur|€|e|k)?\b", working)
        if m and not re.search(r"\bkm\b", working[m.end():m.end() + 4]):
            value = _to_number(m.group(1))
            # A bare "do 2018" is a year, not a price.
            if value and not (1990 <= value <= 2030):
                parsed.add("price_max", int(value), f"do {int(value):,} €".replace(",", "."))
                consume(re.escape(m.group(0)))

    if "price_min" not in parsed.filters:
        m = re.search(rf"(?:preko|iznad|over|above|from|uber)\s*{_NUM}\s*(?:eur|€)\b", working)
        if m:
            value = _to_number(m.group(1))
            if value:
                parsed.add("price_min", int(value), f"od {int(value):,} €".replace(",", "."))
                consume(re.escape(m.group(0)))

    # --- year --------------------------------------------------------------------
    m = re.search(r"(?:od|ab|from|novije od|nakon|after|poslije)\s*(19[89]\d|20[0-3]\d)", working)
    if m:
        parsed.add("year_min", int(m.group(1)), f"od {m.group(1)}.")
        consume(re.escape(m.group(0)))
    m = re.search(r"(19[89]\d|20[0-3]\d)\s*\+", working)
    if m and "year_min" not in parsed.filters:
        parsed.add("year_min", int(m.group(1)), f"od {m.group(1)}.")
        consume(re.escape(m.group(0)))
    m = re.search(r"(?:do|bis|until|prije|before)\s*(19[89]\d|20[0-3]\d)", working)
    if m:
        parsed.add("year_max", int(m.group(1)), f"do {m.group(1)}.")
        consume(re.escape(m.group(0)))
    # A bare year with nothing else attached.
    if "year_min" not in parsed.filters and "year_max" not in parsed.filters:
        m = re.search(r"\b(19[89]\d|20[0-3]\d)\b", working)
        if m:
            parsed.add("year_min", int(m.group(1)), f"od {m.group(1)}.")
            consume(re.escape(m.group(0)))

    # --- power -------------------------------------------------------------------
    m = re.search(rf"(?:od|preko|min|iznad|ab)?\s*{_NUM}\s*(?:ks|hp|ps|konja)\b", working)
    if m:
        value = _to_number(m.group(1))
        if value and 40 <= value <= 1200:
            parsed.add("power_min", int(value), f"od {int(value)} KS")
            consume(re.escape(m.group(0)))

    # --- seats -------------------------------------------------------------------
    m = re.search(r"(\d)\s*(?:sjedal|sjedista|sitze|seats|osoba|mjesta)", working)
    if m:
        parsed.add("seats_min", int(m.group(1)), f"{m.group(1)}+ sjedala")
        consume(re.escape(m.group(0)))

    # --- location ("blizu zagreba", "u münchenu", "50km od splita") ---------------
    for city_key, (city_name, _cc, _lat, _lon) in CITY_INDEX.items():
        stem = norm(city_key)[: max(4, len(city_key) - 2)]
        if re.search(rf"\b{re.escape(stem)}\w*", working):
            radius = 100
            rm = re.search(rf"{_NUM}\s*km\s*(?:od|oko|around|von)", text)
            if rm:
                rv = _to_number(rm.group(1))
                if rv:
                    radius = int(rv)
            parsed.add("near", city_name, f"blizu: {city_name}")
            parsed.filters["radius_km"] = radius
            consume(rf"\b(blizu|kod|u|oko|near|around|in)?\s*{re.escape(stem)}\w*")
            break

    # --- multi-word vocabularies (before single tokens, longest first) ------------
    for phrase, equip in sorted(EQUIPMENT_WORDS.items(), key=lambda kv: -len(kv[0])):
        if " " in phrase and phrase in working:
            parsed.add("equipment", equip, equip)
            consume(re.escape(phrase))
    for phrase, tag in sorted(SOFT_WORDS.items(), key=lambda kv: -len(kv[0])):
        if " " in phrase and phrase in working:
            if tag not in parsed.soft:
                parsed.soft.append(tag)
            consume(re.escape(phrase))

    # --- makes and models --------------------------------------------------------
    def _make_aliases(make: str) -> List[str]:
        aliases = [norm(make)]
        aliases += {
            "Mercedes-Benz": ["mercedes", "merc", "mb"],
            "Volkswagen": ["vw", "folcika"],
            "Škoda": ["skoda"],
            "Land Rover": ["landrover"],
        }.get(make, [])
        return aliases

    for entry in sorted(catalog.CATALOG, key=lambda e: -len(e["model"])):
        model_norm = norm(entry["model"])
        if len(model_norm) >= 3 and re.search(rf"\b{re.escape(model_norm)}\b", working):
            parsed.add("model", entry["model"], entry["model"])
            parsed.add("make", entry["make"], entry["make"])
            consume(rf"\b{re.escape(model_norm)}\b")
            # The make usually sits right next to the model ("skoda octavia combi") --
            # drop it too so it does not survive as a stray keyword.
            for alias in _make_aliases(entry["make"]):
                consume(rf"\b{re.escape(alias)}\b")
            break
    if "make" not in parsed.filters:
        for make in sorted(catalog.MAKES, key=len, reverse=True):
            for alias in _make_aliases(make):
                if re.search(rf"\b{re.escape(alias)}\b", working):
                    parsed.add("make", make, make)
                    consume(rf"\b{re.escape(alias)}\b")
                    break
            if "make" in parsed.filters:
                break

    # --- single-token vocabularies ------------------------------------------------
    tokens = re.findall(r"[a-z0-9\-\.!]+", working)
    for token in tokens:
        if token in FUEL_WORDS:
            fuel = FUEL_WORDS[token]
            if fuel not in parsed.filters.get("fuel", []):
                parsed.add("fuel", fuel, catalog.FUEL_LABELS.get(fuel, fuel))
        elif token in BODY_WORDS:
            body = BODY_WORDS[token]
            if body not in parsed.filters.get("body_type", []):
                parsed.add("body_type", body, catalog.BODY_LABELS.get(body, body))
        elif token in TRANSMISSION_WORDS and "transmission" not in parsed.filters:
            value = TRANSMISSION_WORDS[token]
            parsed.add("transmission", value, "Automatik" if value == "automatic" else "Ručni")
        elif token in DRIVE_WORDS and "drive" not in parsed.filters:
            value = DRIVE_WORDS[token]
            parsed.add("drive", value, {"awd": "4x4 / AWD", "fwd": "Prednji pogon", "rwd": "Stražnji pogon"}[value])
        elif token in CONDITION_WORDS and "condition" not in parsed.filters:
            value = CONDITION_WORDS[token]
            parsed.add("condition", value, "Novo" if value == "new" else "Rabljeno")
        elif token in SELLER_WORDS and "seller_type" not in parsed.filters:
            value = SELLER_WORDS[token]
            parsed.add("seller_type", value, "Privatni prodavač" if value == "private" else "Diler")
        elif token in EQUIPMENT_WORDS:
            equip = EQUIPMENT_WORDS[token]
            if equip not in parsed.filters.get("equipment", []):
                parsed.add("equipment", equip, equip)
        elif token in SOFT_WORDS:
            if SOFT_WORDS[token] not in parsed.soft:
                parsed.soft.append(SOFT_WORDS[token])
        elif token not in STOPWORDS and len(token) > 2 and not token.isdigit():
            parsed.keywords.append(token)

    # Drop leftovers that are only fragments of something already recognised --
    # "panorama krovom" turns "panorama" into a chip and leaves "krovom" behind.
    chip_stems = {
        word[:4]
        for chip in parsed.chips
        for word in re.findall(r"[a-z0-9]+", norm(chip["label"]))
        if len(word) >= 4
    }
    parsed.keywords = [kw for kw in parsed.keywords if not (len(kw) >= 4 and kw[:4] in chip_stems)]

    return parsed


# --------------------------------------------------------------------------------
# filtering + ranking
# --------------------------------------------------------------------------------
def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def matches(listing: dict, f: Dict[str, Any]) -> bool:
    if f.get("make") and listing["make"] not in f["make"]:
        return False
    if f.get("model") and listing["model"] not in f["model"]:
        return False
    if f.get("body_type") and listing["body_type"] not in f["body_type"]:
        return False
    if f.get("fuel") and listing["fuel"] not in f["fuel"]:
        return False
    if f.get("transmission") and listing["transmission"] != f["transmission"]:
        return False
    if f.get("drive") and listing["drive"] != f["drive"]:
        return False
    if f.get("condition") and listing["condition"] != f["condition"]:
        return False
    if f.get("seller_type") and listing["seller"]["type"] != f["seller_type"]:
        return False
    if f.get("price_min") is not None and listing["price_eur"] < f["price_min"]:
        return False
    if f.get("price_max") is not None and listing["price_eur"] > f["price_max"]:
        return False
    if f.get("year_min") is not None and listing["year"] < f["year_min"]:
        return False
    if f.get("year_max") is not None and listing["year"] > f["year_max"]:
        return False
    if f.get("mileage_max") is not None and listing["mileage_km"] > f["mileage_max"]:
        return False
    if f.get("power_min") is not None and listing["power_hp"] < f["power_min"]:
        return False
    if f.get("seats_min") is not None and listing["seats"] < f["seats_min"]:
        return False
    if f.get("equipment"):
        have = set(listing["equipment"])
        if not set(f["equipment"]).issubset(have):
            return False
    if f.get("near"):
        origin = CITY_INDEX.get(norm(f["near"]))
        if origin:
            distance = _haversine(origin[2], origin[3], listing["seller"]["lat"], listing["seller"]["lon"])
            if distance > f.get("radius_km", 100):
                return False
    if f.get("accident_free") and not listing["accident_free"]:
        return False
    if f.get("service_history") and not listing["service_history"]:
        return False
    return True


def keyword_score(listing: dict, keywords: List[str]) -> float:
    if not keywords:
        return 0.0
    haystack = norm(" ".join([
        listing["title"], listing["variant"], listing["description"],
        " ".join(listing["equipment"]), listing["colour"], listing["seller"]["city"],
    ]))
    hits = sum(1 for kw in keywords if kw in haystack)
    return hits / len(keywords)


def soft_score(listing: dict, soft: List[str], pool: List[dict]) -> float:
    """Vague qualifiers reorder rather than filter. Scored 0..1 against the result pool."""
    if not soft:
        return 0.0
    score = 0.0
    prices = [l["price_eur"] for l in pool] or [1]
    p_min, p_max = min(prices), max(prices)
    span = max(p_max - p_min, 1)

    for tag in soft:
        if tag == "cheap":
            score += 1 - (listing["price_eur"] - p_min) / span
        elif tag == "low_km":
            score += max(0.0, 1 - listing["mileage_km"] / 200000)
        elif tag == "recent":
            score += max(0.0, 1 - (2026 - listing["year"]) / 15)
        elif tag == "economical":
            if listing["fuel"] == "electric":
                score += 1.0
            else:
                score += max(0.0, 1 - (listing["consumption"] - 3.5) / 7)
        elif tag == "family":
            score += min(1.0, (listing["seats"] / 7) * 0.5 + (listing["cargo_l"] / 800) * 0.5)
        elif tag == "fast":
            score += min(1.0, listing["power_hp"] / 400)
        elif tag == "reliable":
            score += max(0.0, (listing["reliability"] - 3.0) / 2)
        elif tag == "loaded":
            score += min(1.0, len(listing["equipment"]) / 20)
        elif tag == "city":
            compact = max(0.0, 1 - (listing["length_mm"] - 3500) / 1800)
            score += compact * 0.6 + (0.4 if listing["fuel"] in ("electric", "hybrid", "petrol") else 0.0)
    return score / len(soft)


# Order in which filters get sacrificed when nothing matches: the ones a buyer is
# most likely to bend on go first, identity of the car goes last.
RELAX_ORDER = [
    ("equipment", "opremu"),
    ("drive", "tip pogona"),
    ("power_min", "minimalnu snagu"),
    ("transmission", "vrstu mjenjača"),
    ("seller_type", "tip prodavača"),
    ("near", "lokaciju"),
    ("mileage_max", "ograničenje kilometraže"),
    ("year_min", "ograničenje godišta"),
    ("seats_min", "broj sjedala"),
    ("condition", "stanje vozila"),
    ("price_max", "gornju cijenu"),
    ("fuel", "vrstu goriva"),
    ("body_type", "tip karoserije"),
    ("model", "model"),
    ("make", "marku"),
]


def relaxations(listings: List[dict], filters: Dict[str, Any], max_suggestions: int = 3) -> List[Dict[str, Any]]:
    """When a search returns nothing, work out which single filter is to blame.

    A classifieds site that answers "0 rezultata" and stops has failed the user: the
    interesting information is *which* constraint is the binding one. We drop each
    active filter in turn and report the ones that would open the search back up.
    """
    out: List[Dict[str, Any]] = []
    active = [(key, label) for key, label in RELAX_ORDER if filters.get(key) not in (None, "", [], {})]
    for key, label in active:
        trial = {k: v for k, v in filters.items() if k != key}
        if key == "near":
            trial.pop("radius_km", None)
        count = sum(1 for l in listings if matches(l, trial))
        if count:
            out.append({
                "drop": key,
                "label": label,
                "dropped_value": filters[key],
                "total": count,
            })
    out.sort(key=lambda item: -item["total"])

    # If loosening one constraint barely helps, the query is over-specified -- find the
    # pair worth dropping instead of making the user guess twice.
    if (not out or out[0]["total"] < 5) and len(active) >= 2:
        pairs: List[Dict[str, Any]] = []
        for i, (key_a, label_a) in enumerate(active):
            for key_b, label_b in active[i + 1:]:
                trial = {k: v for k, v in filters.items() if k not in (key_a, key_b)}
                if "near" in (key_a, key_b):
                    trial.pop("radius_km", None)
                count = sum(1 for l in listings if matches(l, trial))
                if count >= 5:
                    pairs.append({
                        "drop": [key_a, key_b],
                        "label": f"{label_a} i {label_b}",
                        "dropped_value": [filters[key_a], filters[key_b]],
                        "total": count,
                    })
        pairs.sort(key=lambda item: -item["total"])
        out.extend(pairs[:2])

    # Still nothing? The query is contradictory rather than merely narrow (an electric
    # Porsche van under €5.000). Give ground in priority order until something appears,
    # so the user always gets a route back instead of a dead end.
    if not out and active:
        dropped: List[str] = []
        labels: List[str] = []
        trial = dict(filters)
        for key, label in active:
            trial.pop(key, None)
            if key == "near":
                trial.pop("radius_km", None)
            dropped.append(key)
            labels.append(label)
            count = sum(1 for l in listings if matches(l, trial))
            if count:
                out.append({
                    "drop": dropped,
                    "label": ", ".join(labels),
                    "dropped_value": [filters[k] for k in dropped],
                    "total": count,
                })
                break

    return out[:max_suggestions]


def diversify(scored: List[Tuple[float, dict]], penalty: float = 0.3, window: int = 60) -> List[dict]:
    """Spread models out through the ranking.

    Ranking purely by score tends to stack eight of the same model in a row, because
    whatever makes one of them score well makes all of them score well. Each time a
    model is placed, its siblings take a penalty, so strong runners-up from other models
    surface instead. Only the top `window` candidates are reconsidered at each step --
    far enough down the list, ordering no longer matters.
    """
    remaining = list(scored)
    placed: Dict[Tuple[str, str], int] = {}
    out: List[dict] = []

    while remaining:
        best_index, best_value = 0, float("-inf")
        for index, (score, listing) in enumerate(remaining[:window]):
            key = (listing["make"], listing["model"])
            adjusted = score - penalty * placed.get(key, 0)
            if adjusted > best_value:
                best_value, best_index = adjusted, index
        _, listing = remaining.pop(best_index)
        key = (listing["make"], listing["model"])
        placed[key] = placed.get(key, 0) + 1
        out.append(listing)
    return out


SORTS = {
    "relevance": None,
    "price_asc": lambda l: l["price_eur"],
    "price_desc": lambda l: -l["price_eur"],
    "mileage_asc": lambda l: l["mileage_km"],
    "year_desc": lambda l: -l["year"],
    "newest": lambda l: l["posted_at"],
    "power_desc": lambda l: -l["power_hp"],
}


def search(
    listings: List[dict],
    query: str = "",
    extra_filters: Optional[Dict[str, Any]] = None,
    sort: str = "relevance",
    limit: int = 24,
    offset: int = 0,
) -> Dict[str, Any]:
    """Run a query and return results plus an explanation of how it was understood."""
    parsed = parse_query(query)
    filters = dict(parsed.filters)
    for key, value in (extra_filters or {}).items():
        if value in (None, "", [], {}):
            continue
        filters[key] = value

    pool = [l for l in listings if matches(l, filters)]

    # Freshness anchors the default feed: with no query there is nothing to be relevant
    # *to*, and ranking an empty search by vehicle quality just fills the homepage with
    # whichever brand scores best on reliability.
    posted = sorted({l["posted_at"] for l in pool})
    rank_by_date = {day: i for i, day in enumerate(posted)}
    span = max(len(posted) - 1, 1)

    def freshness(listing: dict) -> float:
        return rank_by_date.get(listing["posted_at"], 0) / span

    scored = []
    for listing in pool:
        relevance = 0.0
        relevance += keyword_score(listing, parsed.keywords) * 3.0
        relevance += soft_score(listing, parsed.soft, pool) * 2.0
        relevance += freshness(listing) * 0.9
        # Gentle marketplace-quality signals so ties break sensibly.
        relevance += (listing["reliability"] - 3.5) * 0.15
        relevance += 0.2 if listing["service_history"] else 0.0
        relevance += 0.2 if listing["accident_free"] else 0.0
        relevance += 0.15 if listing["seller"]["type"] == "dealer" else 0.0
        if filters.get("near"):
            origin = CITY_INDEX.get(norm(filters["near"]))
            if origin:
                distance = _haversine(origin[2], origin[3], listing["seller"]["lat"], listing["seller"]["lon"])
                listing = {**listing, "distance_km": round(distance)}
                relevance += max(0.0, 1 - distance / max(filters.get("radius_km", 100), 1)) * 0.6
        scored.append((relevance, listing))

    if sort == "relevance":
        scored.sort(key=lambda pair: (-pair[0], pair[1]["price_eur"]))
        ordered = diversify(scored)
    else:
        ordered = [listing for _, listing in scored]
        key = SORTS.get(sort)
        if key:
            ordered.sort(key=key)

    window = ordered[offset: offset + limit]
    payload = {
        "total": len(ordered),
        "offset": offset,
        "limit": limit,
        "results": window,
        "understood": parsed.to_dict(),
        "facets": build_facets(pool),
        "relaxations": [],
        "fallback": None,
    }

    if not ordered and filters:
        options = relaxations(listings, filters)
        payload["relaxations"] = options
        if options:
            # Show the widest relaxation's results rather than an empty page, clearly
            # flagged so the user knows a constraint was set aside.
            best = max(options, key=lambda item: item["total"])
            dropped = best["drop"] if isinstance(best["drop"], list) else [best["drop"]]
            trial = {k: v for k, v in filters.items() if k not in dropped}
            if "near" in dropped:
                trial.pop("radius_km", None)
            widened = search(listings, "", trial, sort, limit, 0)
            payload["fallback"] = {
                "dropped": dropped,
                "label": best["label"],
                "total": widened["total"],
                "results": widened["results"],
            }
            # Facets must describe what is actually on screen, otherwise the filter rail
            # renders empty headings next to a page full of results.
            payload["facets"] = widened["facets"]
    return payload


def build_facets(pool: List[dict]) -> Dict[str, Any]:
    """Counts for the filter rail, computed from the current result pool."""
    def tally(key):
        counts: Dict[str, int] = {}
        for listing in pool:
            counts[listing[key]] = counts.get(listing[key], 0) + 1
        return dict(sorted(counts.items(), key=lambda kv: -kv[1]))

    prices = sorted(l["price_eur"] for l in pool)
    return {
        "make": tally("make"),
        "body_type": tally("body_type"),
        "fuel": tally("fuel"),
        "transmission": tally("transmission"),
        "price_min": prices[0] if prices else 0,
        "price_max": prices[-1] if prices else 0,
        "price_median": prices[len(prices) // 2] if prices else 0,
    }


def suggest(listings: List[dict], prefix: str, limit: int = 8) -> List[Dict[str, str]]:
    """Type-ahead: makes, models and a few canned smart queries."""
    p = norm(prefix)
    if not p:
        return []
    out: List[Dict[str, str]] = []
    seen = set()
    for entry in catalog.CATALOG:
        full = f"{entry['make']} {entry['model']}"
        if p in norm(full) and full not in seen:
            seen.add(full)
            count = sum(1 for l in listings if l["make"] == entry["make"] and l["model"] == entry["model"])
            if count:
                out.append({"text": full, "type": "model", "hint": f"{count} oglasa"})
    for make in catalog.MAKES:
        if norm(make).startswith(p) and make not in seen:
            seen.add(make)
            count = sum(1 for l in listings if l["make"] == make)
            if count:
                out.append({"text": make, "type": "make", "hint": f"{count} oglasa"})
    templates = [
        "karavan do 15000 eur dizel automatik",
        "obiteljski suv 7 sjedala 4x4",
        "električni auto malo km",
        "jeftin gradski auto do 8000 eur",
        "bmw karavan od 2018 blizu Zagreba",
    ]
    for tmpl in templates:
        if p in norm(tmpl) and len(out) < limit:
            out.append({"text": tmpl, "type": "query", "hint": "pametna pretraga"})
    return out[:limit]
