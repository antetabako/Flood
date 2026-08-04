# AutoMatch — automobilski marketplace

Marketplace koji spaja tri stvari koje inače ne idu zajedno:

- **razgovornu pretragu** kakvu ima Facebook Marketplace — jedno polje, pišeš kako govoriš;
- **strukturu podataka** kakvu imaju AutoScout24 i mobile.de — svaki oglas je pun set
  polja (pogon, klirens, vučna masa, CO₂, TCO), a ne slobodan tekst;
- **lifestyle wizard** koji te pita o životu, a ne o autima, pa iz toga izvede koje ti
  vozilo stvarno treba — i obrazloži svaku preporuku.

```
pip install -r marketplace/requirements.txt
python -m marketplace.seed              # generira demo oglase
uvicorn marketplace.app:app --reload    # http://127.0.0.1:8000
```

---

## 1. Razgovorna pretraga koja pokazuje što je razumjela

Upišeš:

```
bmw karavan do 15000 eur dizel automatik od 2015 blizu zagreba
```

Sustav to pretvori u prave filtere i **vrati chipove** koji pokazuju kako je rečenicu
razumio:

| chip | filter |
|---|---|
| BMW | `make=BMW` |
| Karavan | `body_type=estate` |
| do 15.000 € | `price_max=15000` |
| Dizel | `fuel=diesel` |
| Automatik | `transmission=automatic` |
| od 2015. | `year_min=2015` |
| blizu: Zagreb | `near=Zagreb, radius_km=100` |

Svaki chip se može ukloniti. To je namjerno: razgovorno sučelje bez uvida u vlastito
tumačenje je crna kutija, a pogrešno shvaćen upit korisnik ne može popraviti ako ne vidi
gdje je pošlo po zlu.

Podržani su hrvatski, njemački i engleski izrazi, s dijakriticima i bez njih
(`električni` = `elektricni` = `struja` = `EV`).

**Neodređene riječi ne filtriraju, nego rangiraju.** `jeftin`, `malo km`, `obiteljski`,
`pouzdan`, `gradski` mijenjaju redoslijed rezultata, ali nikad ne isprazne stranicu —
jer nitko ne zna gdje je tvoja granica za „jeftino".

### Kad nema rezultata

Prazna stranica s „0 oglasa" je neuspjeh: zanimljiv podatak je **koji uvjet je kriv**.
Sustav zato redom izbacuje po jedan filter i javlja koji bi otvorio pretragu:

```json
"relaxations": [
  {"drop": "body_type", "label": "tip karoserije", "total": 1},
  {"drop": ["near", "price_max"], "label": "lokaciju i gornju cijenu", "total": 6}
]
```

Ako ni jedan ni par filtera ne pomogne (npr. električni Porsche kombi do 5.000 €),
popušta kumulativno dok nešto ne nađe. Uvijek postoji put natrag.

---

## 2. Lifestyle wizard

Klasifikacijski portali pretpostavljaju da već znaš odgovor — filtriraš po karoseriji i
gorivu, što znači da si već zaključio da trebaš karavan s dizelom. Većina ljudi nije.
Znaju kako žive: dvoje djece, pas, 30.000 km godišnje, garaža bez punjača i brijeg koji
se u siječnju zaledi.

Wizard pita 10 pitanja o tome (`GET /api/wizard` vraća shemu, frontend je samo prikazuje),
pa iz odgovora izvodi konkretne zahtjeve:

| odgovor | zaključak |
|---|---|
| < 8.000 km/god + gradska vožnja | dizel pada na 0.15 — DPF filter ne voli kratke hladne vožnje |
| > 25.000 km/god | dizel na 1.0, benzin na 0.35 |
| parking u uskoj ulici | `max_length_mm = 4400` |
| nema punjača kod kuće | električni pada na 0.3, plug-in na 0.4 |
| snijeg zimi | `awd_need = 0.7`, klirens ≥ 160 mm |
| kamp-prikolica | `tow_kg = 2000` |

Neke stvari nisu „malo lošije" nego **nemoguće**. Auto koji ne može primiti obitelj ili
odvući prikolicu ne rješava zadatak koliko god bio udoban, pa takvi nedostaci djeluju kao
množitelj na kraju izračuna, a ne kao još jedan minus u zbroju:

```python
gate *= 0.55 ** seats_deficit        # premalo sjedala
gate *= 0.3                          # vučna masa ispod polovice potrebne
gate *= 0.55                         # pravi off-road bez 4x4
```

Rezultat je ocjena 0–100 **s razlozima**:

```
88  Škoda Octavia Combi 145 HP 4x4 TDI   10.800 €   2.456 €/god
    + Znatno ispod budžeta (10.800 € od 15.000 €)
    + Dizel — isplati se pri 20.000 km godišnje
    + Prtljažnik od 640 l bez problema prima kolica
    − Klirens 140 mm je nizak za tvoj teren
```

Ocjena bez razloga je samo magičan broj; ovako je preporuka podložna raspravi.

### Trošak držanja

Uz svaki oglas ide procjena onoga što auto košta dok ga imaš, ne samo koliko se plaća:
gorivo/struja, servis (skalira s cijenom, složenošću i pouzdanošću), osiguranje, porez,
gume i amortizacija kroz 3 godine. Cijene energenata su u `lifestyle.ENERGY_PRICES` i
izložene preko `/api/meta` da sučelje može pokazati s čime je računalo.

---

## 3. Podaci

```
python -m marketplace.seed                 # 240 oglasa, offline
python -m marketplace.seed -n 600 --seed 7 # reproducibilno
python -m marketplace.seed --online        # provjeri katalog kroz NHTSA vPIC
python -m marketplace.seed --vin WBA8E9G50GNT12345
```

Dva izvora:

- **[NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/)** — besplatan, bez ključa i bez limita.
  Jedini stvarno otvoren auto-API ozbiljnog opsega. Daje autoritativne nazive marki i
  modela, klasu karoserije i pogon iz proizvođačkih prijava. Koristi se za provjeru i
  proširenje lokalnog kataloga, te za dekodiranje VIN-a (`GET /api/vin/{vin}`).
- **`catalog.py`** — vPIC zna kako se auto zove, ali ništa o cijeni, prtljažniku ili
  troškovima držanja, pa komercijalni atributi dolaze odavde (41 model, EU tržište).

Sami oglasi (cijena, kilometraža, prodavač, oprema) sintetiziraju se determinističkim
seedom, pa je set reproducibilan i pregledan u diffu. Cijene idu kroz EU krivulju
ostatka vrijednosti (–22 % prve godine, pa sve pliće) uz korekciju za kilometražu.

> **Napomena o mreži:** `--online` traži izlaz prema `vpic.nhtsa.dot.gov`. U okruženjima
> gdje je to blokirano seeder to javi i nastavi s lokalnim katalogom — demo radi offline.

### Slike

Prave fotografije oglasa žive iza CDN-ova koji nisu svugdje dostupni i nisu naše da ih
dijelimo. Umjesto slomljenih `<img>` tagova, `vehicle_images.py` renderira SVG bočni
profil po oglasu: silueta dolazi iz tipa karoserije, boja iz boje vozila, a obje su
izvedene iz ID-a pa isti auto uvijek izgleda isto. Osam profila (hatchback, limuzina,
karavan, SUV, coupé, kabriolet, kombi, pickup).

Ako `seed.py` radi na mreži bez ograničenja, može ih zamijeniti fotorealističnim
renderima s imagin.studio CDN-a — frontend ne mari, samo prikazuje `listing.images[]`.

---

## API

| endpoint | opis |
|---|---|
| `GET /api/meta` | rječnici, oznake, rasponi — sve što sučelju treba za filtere |
| `GET /api/listings?q=…` | pretraga; `q` prima slobodan tekst, eksplicitni parametri imaju prednost |
| `POST /api/search` | isto, s JSON tijelom |
| `GET /api/parse?q=…` | samo tumačenje upita, bez pretrage |
| `GET /api/suggest?q=…` | prijedlozi dok tipkaš |
| `GET /api/listings/{id}` | detalji + TCO + procjena cijene vs. tržište + slični |
| `GET /api/listings/{id}/image.svg` | slika vozila |
| `GET /api/wizard` | shema pitanja |
| `POST /api/wizard/recommend` | preporuke s ocjenama i razlozima |
| `POST /api/compare` | usporedba 2–4 vozila s TCO-om |
| `GET /api/vin/{vin}` | dekodiranje VIN-a kroz vPIC |

Interaktivna dokumentacija: `/docs`.

### Primjer

```bash
curl 'http://127.0.0.1:8000/api/listings?q=obiteljski+suv+7+sjedala+4x4+do+30000+eur'

curl -X POST http://127.0.0.1:8000/api/wizard/recommend \
  -H 'Content-Type: application/json' \
  -d '{"household":"small_family","primary_use":"commute","annual_km":"25_40k",
       "parking":"driveway","cargo":["stroller","dog"],"terrain":"snow",
       "towing":"light","budget":25000,
       "priorities":["running_costs","reliability","safety"],"driving_style":"calm"}'
```

---

## Sučelje

Vanilla JS, bez build koraka. Prati temu sustava (svijetla/tamna).

- naslovnica: feed rangiran po svježini uz raznolikost modela — bez toga se cijela
  stranica napuni jednim modelom koji dobro skida na pouzdanosti
- filter rail s brojačima koji se osvježavaju iz trenutnog skupa rezultata
- detalj oglasa: puna specifikacija, TCO, „cijena je povoljna/u rangu/skupa" u odnosu na
  medijan usporedivih vozila
- usporedba do 4 vozila (desni klik na karticu ili gumb u detalju) s označenim najboljim
  vrijednostima po retku
- stanje pretrage živi u URL-u, pa je pretraga djeljiva

## Samostalni demo

```bash
python -m marketplace.demo.build     # marketplace/demo/index.html, otvori u pregledniku
python -m marketplace.demo.verify    # provjeri da JS port odgovara Pythonu
```

Jedna HTML datoteka bez servera i bez mreže — parsiranje, rangiranje, opuštanje, wizard,
troškovi i slike rade u pregledniku. Datoteka je generirana i nije u gitu; `build.py` je
reproducira iz izvora pokraj sebe.

Demo koristi **iste** `static/app.js` i `static/styles.css` kao prava aplikacija —
zamjenjuje se samo transport (`demo/transport.js` usmjerava rute na lokalni engine
umjesto na `fetch`), pa se sučelje ne duplicira.

Logika *jest* duplicirana — `demo/engine.js` je port `search.py` i `lifestyle.py` — pa
`demo/verify.py` pušta iste upite i profile kroz obje implementacije i pada ako se
raziđu u parsiranim filterima, redoslijedu rezultata, izboru opuštanja ili ocjenama.

## Testovi

```bash
python -m pytest marketplace/tests/ -q      # 75 testova
python -m marketplace.demo.verify           # 75 slučajeva Python vs. JS
```

Pokrivaju parsiranje upita (uključujući `do 2018` = godina, ne cijena, i `do 150 tis km`
= kilometraža, ne cijena), primjenu filtera, opuštanje kod nula rezultata, gates u
wizardu i konzistentnost podataka.

## Struktura

```
marketplace/
├── app.py              FastAPI rute
├── search.py           parser upita, filtriranje, rangiranje, opuštanje
├── lifestyle.py        wizard, izvođenje zahtjeva, ocjenjivanje, TCO
├── catalog.py          referentni katalog vozila i tržišna geografija
├── seed.py             vPIC klijent + generator oglasa
├── vehicle_images.py   SVG renderer vozila
├── static/             sučelje (index.html, app.js, styles.css)
├── demo/               samostalni build: JS port engine-a + provjera slaganja
├── data/listings.json  generirani demo set
└── tests/
```
