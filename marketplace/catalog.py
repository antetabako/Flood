"""Vehicle reference catalogue.

Each entry describes a model as the classifieds portals do -- body type, segment,
powertrain options, dimensions, running costs -- plus the handful of extra numbers the
lifestyle engine needs to reason about a car (cargo litres, ground clearance, towing
capacity, seat count). Prices are "new, well-equipped, EUR" and the seeder depreciates
them from there.
"""

from __future__ import annotations

from typing import Dict, List

# fuel keys: petrol | diesel | hybrid | phev | electric | lpg
Model = Dict[str, object]

CATALOG: List[Model] = [
    # --- city / small ------------------------------------------------------------
    {"make": "Volkswagen", "model": "up!", "body": "hatchback", "segment": "city",
     "fuels": ["petrol", "electric"], "power_hp": [60, 83], "seats": 4, "doors": 3,
     "price_new": 15900, "length_mm": 3600, "cargo_l": 251, "clearance_mm": 138,
     "tow_kg": 0, "awd": False, "cons": 4.8, "reliability": 4.2, "since": 2011},
    {"make": "Fiat", "model": "500", "body": "hatchback", "segment": "city",
     "fuels": ["petrol", "hybrid", "electric"], "power_hp": [69, 118], "seats": 4, "doors": 3,
     "price_new": 18500, "length_mm": 3630, "cargo_l": 185, "clearance_mm": 130,
     "tow_kg": 0, "awd": False, "cons": 5.0, "reliability": 3.4, "since": 2007},
    {"make": "Toyota", "model": "Yaris", "body": "hatchback", "segment": "small",
     "fuels": ["petrol", "hybrid"], "power_hp": [72, 130], "seats": 5, "doors": 5,
     "price_new": 22900, "length_mm": 3940, "cargo_l": 286, "clearance_mm": 140,
     "tow_kg": 450, "awd": False, "cons": 4.2, "reliability": 4.8, "since": 2011},
    {"make": "Renault", "model": "Clio", "body": "hatchback", "segment": "small",
     "fuels": ["petrol", "diesel", "hybrid", "lpg"], "power_hp": [75, 145], "seats": 5, "doors": 5,
     "price_new": 21500, "length_mm": 4050, "cargo_l": 391, "clearance_mm": 140,
     "tow_kg": 900, "awd": False, "cons": 4.9, "reliability": 3.6, "since": 2012},
    {"make": "Opel", "model": "Corsa", "body": "hatchback", "segment": "small",
     "fuels": ["petrol", "diesel", "electric"], "power_hp": [75, 136], "seats": 5, "doors": 5,
     "price_new": 20900, "length_mm": 4060, "cargo_l": 309, "clearance_mm": 140,
     "tow_kg": 850, "awd": False, "cons": 5.1, "reliability": 3.7, "since": 2014},

    # --- compact ------------------------------------------------------------------
    {"make": "Volkswagen", "model": "Golf", "body": "hatchback", "segment": "compact",
     "fuels": ["petrol", "diesel", "hybrid", "phev"], "power_hp": [90, 245], "seats": 5, "doors": 5,
     "price_new": 32500, "length_mm": 4285, "cargo_l": 381, "clearance_mm": 142,
     "tow_kg": 1500, "awd": False, "cons": 5.2, "reliability": 4.0, "since": 2012},
    {"make": "Volkswagen", "model": "Golf Variant", "body": "estate", "segment": "compact",
     "fuels": ["petrol", "diesel"], "power_hp": [110, 200], "seats": 5, "doors": 5,
     "price_new": 34500, "length_mm": 4635, "cargo_l": 611, "clearance_mm": 142,
     "tow_kg": 1600, "awd": False, "cons": 5.3, "reliability": 4.0, "since": 2013},
    {"make": "Škoda", "model": "Octavia Combi", "body": "estate", "segment": "compact",
     "fuels": ["petrol", "diesel", "phev", "cng"], "power_hp": [110, 245], "seats": 5, "doors": 5,
     "price_new": 33900, "length_mm": 4689, "cargo_l": 640, "clearance_mm": 145,
     "tow_kg": 1600, "awd": True, "cons": 5.0, "reliability": 4.3, "since": 2013},
    {"make": "Ford", "model": "Focus", "body": "hatchback", "segment": "compact",
     "fuels": ["petrol", "diesel", "hybrid"], "power_hp": [100, 190], "seats": 5, "doors": 5,
     "price_new": 28900, "length_mm": 4378, "cargo_l": 375, "clearance_mm": 140,
     "tow_kg": 1500, "awd": False, "cons": 5.4, "reliability": 3.8, "since": 2011},
    {"make": "BMW", "model": "1 Series", "body": "hatchback", "segment": "premium-compact",
     "fuels": ["petrol", "diesel"], "power_hp": [116, 306], "seats": 5, "doors": 5,
     "price_new": 39900, "length_mm": 4335, "cargo_l": 380, "clearance_mm": 138,
     "tow_kg": 1300, "awd": True, "cons": 5.6, "reliability": 3.9, "since": 2011},
    {"make": "Mercedes-Benz", "model": "A-Class", "body": "hatchback", "segment": "premium-compact",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [116, 306], "seats": 5, "doors": 5,
     "price_new": 41500, "length_mm": 4419, "cargo_l": 370, "clearance_mm": 137,
     "tow_kg": 1300, "awd": True, "cons": 5.5, "reliability": 3.7, "since": 2012},
    {"make": "Audi", "model": "A3 Sportback", "body": "hatchback", "segment": "premium-compact",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [110, 333], "seats": 5, "doors": 5,
     "price_new": 40500, "length_mm": 4343, "cargo_l": 380, "clearance_mm": 140,
     "tow_kg": 1500, "awd": True, "cons": 5.4, "reliability": 4.0, "since": 2012},

    # --- mid / executive ----------------------------------------------------------
    {"make": "BMW", "model": "3 Series Touring", "body": "estate", "segment": "premium-mid",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [150, 374], "seats": 5, "doors": 5,
     "price_new": 54900, "length_mm": 4713, "cargo_l": 500, "clearance_mm": 140,
     "tow_kg": 1800, "awd": True, "cons": 5.4, "reliability": 4.0, "since": 2012},
    {"make": "BMW", "model": "5 Series", "body": "sedan", "segment": "executive",
     "fuels": ["petrol", "diesel", "phev", "electric"], "power_hp": [190, 530], "seats": 5, "doors": 4,
     "price_new": 68900, "length_mm": 5060, "cargo_l": 520, "clearance_mm": 136,
     "tow_kg": 2000, "awd": True, "cons": 5.9, "reliability": 3.9, "since": 2010},
    {"make": "Audi", "model": "A4 Avant", "body": "estate", "segment": "premium-mid",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [136, 347], "seats": 5, "doors": 5,
     "price_new": 52900, "length_mm": 4762, "cargo_l": 495, "clearance_mm": 140,
     "tow_kg": 1900, "awd": True, "cons": 5.5, "reliability": 4.0, "since": 2008},
    {"make": "Mercedes-Benz", "model": "C-Class T-Modell", "body": "estate", "segment": "premium-mid",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [163, 408], "seats": 5, "doors": 5,
     "price_new": 55900, "length_mm": 4751, "cargo_l": 490, "clearance_mm": 138,
     "tow_kg": 1800, "awd": True, "cons": 5.6, "reliability": 3.8, "since": 2011},
    {"make": "Škoda", "model": "Superb Combi", "body": "estate", "segment": "mid",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [150, 280], "seats": 5, "doors": 5,
     "price_new": 44900, "length_mm": 4902, "cargo_l": 690, "clearance_mm": 150,
     "tow_kg": 2200, "awd": True, "cons": 5.4, "reliability": 4.3, "since": 2015},
    {"make": "Volkswagen", "model": "Passat Variant", "body": "estate", "segment": "mid",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [122, 272], "seats": 5, "doors": 5,
     "price_new": 45900, "length_mm": 4917, "cargo_l": 650, "clearance_mm": 148,
     "tow_kg": 2200, "awd": True, "cons": 5.3, "reliability": 4.0, "since": 2010},
    {"make": "Toyota", "model": "Corolla Touring Sports", "body": "estate", "segment": "compact",
     "fuels": ["hybrid"], "power_hp": [122, 196], "seats": 5, "doors": 5,
     "price_new": 35900, "length_mm": 4650, "cargo_l": 596, "clearance_mm": 140,
     "tow_kg": 750, "awd": True, "cons": 4.5, "reliability": 4.8, "since": 2019},

    # --- SUV ----------------------------------------------------------------------
    {"make": "Dacia", "model": "Duster", "body": "suv", "segment": "budget-suv",
     "fuels": ["petrol", "diesel", "lpg", "hybrid"], "power_hp": [90, 150], "seats": 5, "doors": 5,
     "price_new": 22900, "length_mm": 4341, "cargo_l": 478, "clearance_mm": 214,
     "tow_kg": 1500, "awd": True, "cons": 6.2, "reliability": 3.9, "since": 2010},
    {"make": "Volkswagen", "model": "Tiguan", "body": "suv", "segment": "suv",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [130, 320], "seats": 5, "doors": 5,
     "price_new": 42900, "length_mm": 4539, "cargo_l": 615, "clearance_mm": 200,
     "tow_kg": 2200, "awd": True, "cons": 6.3, "reliability": 3.9, "since": 2008},
    {"make": "Škoda", "model": "Kodiaq", "body": "suv", "segment": "suv",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [150, 245], "seats": 7, "doors": 5,
     "price_new": 46900, "length_mm": 4758, "cargo_l": 835, "clearance_mm": 194,
     "tow_kg": 2500, "awd": True, "cons": 6.4, "reliability": 4.2, "since": 2016},
    {"make": "BMW", "model": "X3", "body": "suv", "segment": "premium-suv",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [184, 510], "seats": 5, "doors": 5,
     "price_new": 64900, "length_mm": 4708, "cargo_l": 550, "clearance_mm": 204,
     "tow_kg": 2400, "awd": True, "cons": 6.6, "reliability": 4.0, "since": 2010},
    {"make": "Audi", "model": "Q5", "body": "suv", "segment": "premium-suv",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [163, 367], "seats": 5, "doors": 5,
     "price_new": 63900, "length_mm": 4682, "cargo_l": 520, "clearance_mm": 208,
     "tow_kg": 2400, "awd": True, "cons": 6.7, "reliability": 4.0, "since": 2008},
    {"make": "Volvo", "model": "XC60", "body": "suv", "segment": "premium-suv",
     "fuels": ["petrol", "diesel", "phev"], "power_hp": [163, 455], "seats": 5, "doors": 5,
     "price_new": 62900, "length_mm": 4708, "cargo_l": 483, "clearance_mm": 216,
     "tow_kg": 2400, "awd": True, "cons": 6.8, "reliability": 4.2, "since": 2008},
    {"make": "Volvo", "model": "XC90", "body": "suv", "segment": "premium-suv",
     "fuels": ["diesel", "phev"], "power_hp": [190, 455], "seats": 7, "doors": 5,
     "price_new": 79900, "length_mm": 4953, "cargo_l": 680, "clearance_mm": 227,
     "tow_kg": 2700, "awd": True, "cons": 7.4, "reliability": 4.1, "since": 2015},
    {"make": "Toyota", "model": "RAV4", "body": "suv", "segment": "suv",
     "fuels": ["hybrid", "phev"], "power_hp": [163, 306], "seats": 5, "doors": 5,
     "price_new": 47900, "length_mm": 4600, "cargo_l": 580, "clearance_mm": 195,
     "tow_kg": 1650, "awd": True, "cons": 5.6, "reliability": 4.7, "since": 2013},
    {"make": "Jeep", "model": "Wrangler", "body": "suv", "segment": "offroad",
     "fuels": ["petrol", "phev"], "power_hp": [200, 380], "seats": 5, "doors": 5,
     "price_new": 69900, "length_mm": 4882, "cargo_l": 533, "clearance_mm": 242,
     "tow_kg": 2495, "awd": True, "cons": 10.8, "reliability": 3.3, "since": 2011},
    {"make": "Land Rover", "model": "Defender", "body": "suv", "segment": "offroad",
     "fuels": ["diesel", "phev"], "power_hp": [200, 525], "seats": 7, "doors": 5,
     "price_new": 84900, "length_mm": 5018, "cargo_l": 786, "clearance_mm": 291,
     "tow_kg": 3500, "awd": True, "cons": 9.2, "reliability": 3.0, "since": 2020},

    # --- electric -----------------------------------------------------------------
    {"make": "Tesla", "model": "Model 3", "body": "sedan", "segment": "electric",
     "fuels": ["electric"], "power_hp": [283, 510], "seats": 5, "doors": 4,
     "price_new": 44900, "length_mm": 4720, "cargo_l": 594, "clearance_mm": 138,
     "tow_kg": 1000, "awd": True, "cons": 14.5, "reliability": 3.8, "since": 2019},
    {"make": "Tesla", "model": "Model Y", "body": "suv", "segment": "electric",
     "fuels": ["electric"], "power_hp": [299, 460], "seats": 5, "doors": 5,
     "price_new": 49900, "length_mm": 4751, "cargo_l": 854, "clearance_mm": 167,
     "tow_kg": 1600, "awd": True, "cons": 15.7, "reliability": 3.7, "since": 2021},
    {"make": "Volkswagen", "model": "ID.4", "body": "suv", "segment": "electric",
     "fuels": ["electric"], "power_hp": [170, 340], "seats": 5, "doors": 5,
     "price_new": 46900, "length_mm": 4584, "cargo_l": 543, "clearance_mm": 174,
     "tow_kg": 1200, "awd": True, "cons": 16.3, "reliability": 3.6, "since": 2021},
    {"make": "Hyundai", "model": "Kona Electric", "body": "suv", "segment": "electric",
     "fuels": ["electric"], "power_hp": [136, 218], "seats": 5, "doors": 5,
     "price_new": 39900, "length_mm": 4355, "cargo_l": 466, "clearance_mm": 170,
     "tow_kg": 300, "awd": False, "cons": 14.7, "reliability": 4.3, "since": 2018},
    {"make": "Renault", "model": "Zoe", "body": "hatchback", "segment": "electric",
     "fuels": ["electric"], "power_hp": [108, 135], "seats": 5, "doors": 5,
     "price_new": 32900, "length_mm": 4087, "cargo_l": 338, "clearance_mm": 120,
     "tow_kg": 0, "awd": False, "cons": 17.2, "reliability": 3.5, "since": 2013},

    # --- vans / transport ---------------------------------------------------------
    {"make": "Volkswagen", "model": "Multivan", "body": "van", "segment": "van",
     "fuels": ["diesel", "phev"], "power_hp": [136, 218], "seats": 7, "doors": 5,
     "price_new": 62900, "length_mm": 4973, "cargo_l": 469, "clearance_mm": 178,
     "tow_kg": 2000, "awd": True, "cons": 7.2, "reliability": 3.8, "since": 2015},
    {"make": "Ford", "model": "Transit Custom", "body": "van", "segment": "commercial",
     "fuels": ["diesel", "phev", "electric"], "power_hp": [105, 170], "seats": 3, "doors": 4,
     "price_new": 38900, "length_mm": 5450, "cargo_l": 6000, "clearance_mm": 190,
     "tow_kg": 2500, "awd": False, "cons": 7.6, "reliability": 3.7, "since": 2012},
    {"make": "Citroën", "model": "Berlingo", "body": "van", "segment": "van",
     "fuels": ["diesel", "petrol", "electric"], "power_hp": [102, 130], "seats": 7, "doors": 5,
     "price_new": 31900, "length_mm": 4753, "cargo_l": 775, "clearance_mm": 175,
     "tow_kg": 1500, "awd": False, "cons": 5.8, "reliability": 3.6, "since": 2018},
    {"make": "Ford", "model": "Ranger", "body": "pickup", "segment": "pickup",
     "fuels": ["diesel"], "power_hp": [170, 292], "seats": 5, "doors": 4,
     "price_new": 52900, "length_mm": 5370, "cargo_l": 1200, "clearance_mm": 234,
     "tow_kg": 3500, "awd": True, "cons": 8.5, "reliability": 3.8, "since": 2012},

    # --- fun ----------------------------------------------------------------------
    {"make": "Mazda", "model": "MX-5", "body": "convertible", "segment": "roadster",
     "fuels": ["petrol"], "power_hp": [132, 184], "seats": 2, "doors": 2,
     "price_new": 34900, "length_mm": 3915, "cargo_l": 130, "clearance_mm": 135,
     "tow_kg": 0, "awd": False, "cons": 6.4, "reliability": 4.5, "since": 2015},
    {"make": "Porsche", "model": "911", "body": "coupe", "segment": "sports",
     "fuels": ["petrol"], "power_hp": [385, 650], "seats": 4, "doors": 2,
     "price_new": 139900, "length_mm": 4519, "cargo_l": 132, "clearance_mm": 120,
     "tow_kg": 0, "awd": True, "cons": 10.2, "reliability": 4.1, "since": 2012},
    {"make": "BMW", "model": "4 Series Coupé", "body": "coupe", "segment": "premium-mid",
     "fuels": ["petrol", "diesel"], "power_hp": [184, 510], "seats": 4, "doors": 2,
     "price_new": 62900, "length_mm": 4768, "cargo_l": 440, "clearance_mm": 135,
     "tow_kg": 1600, "awd": True, "cons": 6.8, "reliability": 3.9, "since": 2014},
]

# Equipment pool, roughly ordered by how often it shows up in listings.
EQUIPMENT = [
    "Klima uređaj", "Automatska klima", "Navigacija", "Bluetooth", "Apple CarPlay",
    "Android Auto", "Tempomat", "Adaptivni tempomat", "Parkirni senzori", "Kamera 360°",
    "Kamera unatrag", "Grijana sjedala", "Kožna sjedala", "Panorama krov", "LED svjetla",
    "Matrix LED", "Alu felge", "Vučna kuka", "Sustav održavanja trake", "Asistent za mrtvi kut",
    "Bežično punjenje", "Head-up display", "Električna vrata prtljažnika", "Zimske gume",
    "Servisna knjiga", "Start/stop", "Isofix", "Digitalni kokpit",
]

# Marketplace geography -- DACH + regional, the way AS24/mobile.de overlap.
CITIES = [
    ("München", "DE", 48.137, 11.575), ("Berlin", "DE", 52.520, 13.405),
    ("Hamburg", "DE", 53.551, 9.993), ("Köln", "DE", 50.937, 6.960),
    ("Frankfurt am Main", "DE", 50.110, 8.682), ("Stuttgart", "DE", 48.776, 9.183),
    ("Düsseldorf", "DE", 51.227, 6.773), ("Leipzig", "DE", 51.340, 12.375),
    ("Bremen", "DE", 53.079, 8.802), ("Hannover", "DE", 52.376, 9.732),
    ("Wien", "AT", 48.208, 16.373), ("Graz", "AT", 47.071, 15.439),
    ("Salzburg", "AT", 47.809, 13.055), ("Innsbruck", "AT", 47.269, 11.404),
    ("Zürich", "CH", 47.377, 8.542), ("Bern", "CH", 46.948, 7.447),
    ("Zagreb", "HR", 45.815, 15.982), ("Split", "HR", 43.508, 16.440),
    ("Rijeka", "HR", 45.327, 14.442), ("Osijek", "HR", 45.555, 18.695),
    ("Ljubljana", "SI", 46.056, 14.506), ("Maribor", "SI", 46.554, 15.646),
]

DEALER_NAMES = [
    "Autohaus Meridian", "Premium Cars GmbH", "AutoZentrum Nord", "Mobil Handel",
    "Carline Group", "Autohaus Berger", "EuroMotors", "Auto Kuća Horizont",
    "Drive & Trade", "Autohaus Lindner", "Motorwelt AG", "Best Cars Import",
]

FIRST_NAMES = [
    "Markus", "Stefan", "Andrea", "Thomas", "Julia", "Ivan", "Marko", "Ana",
    "Petra", "Lukas", "Sandra", "Nikola", "Elena", "Tobias", "Maja", "Christian",
]

MAKES = sorted({m["make"] for m in CATALOG})
BODY_TYPES = sorted({m["body"] for m in CATALOG})
FUEL_TYPES = ["petrol", "diesel", "hybrid", "phev", "electric", "lpg", "cng"]

FUEL_LABELS = {
    "petrol": "Benzin", "diesel": "Dizel", "hybrid": "Hibrid",
    "phev": "Plug-in hibrid", "electric": "Električni", "lpg": "Plin (LPG)",
    "cng": "Plin (CNG)",
}

BODY_LABELS = {
    "hatchback": "Hatchback", "sedan": "Limuzina", "estate": "Karavan",
    "suv": "SUV / Terenac", "coupe": "Coupé", "convertible": "Kabriolet",
    "van": "Kombi / Monovolumen", "pickup": "Pickup",
}


def find_model(make: str, model: str) -> Model | None:
    for entry in CATALOG:
        if entry["make"].lower() == make.lower() and entry["model"].lower() == model.lower():
            return entry
    return None
