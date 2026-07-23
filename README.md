# 🌊 Karta Poplava - Sjeverna Njemačka

Vizualizacija poplave ako je razina vode na nadmorskoj visini Hannovera (55m)

## 📍 O Projektu

Ova analiza prikazuje koja bi područja bila pod vodom ako bi se voda podigla do nadmorske visine Hannovera (**55 metara**).

**Pokrivene zemlje:**
- 🇩🇪 Njemačka (sjever)
- 🇬🇧 Engleska
- 🇮🇪 Irska
- 🇳🇱 Nizozemska
- 🇧🇪 Belgija
- 🇫🇷 Francuska
- 🇩🇰 Danska

## 📊 Kartografska Vizualizacija Poplava

![Karta poplava](flood_map.png)

**Karakteristike:**
- ✅ Jasne granice država
- ✅ Poplavljena područja prikazana u plavoj boji
- ✅ Svi veći gradovi označeni
- ✅ Hannover (referentna točka) - žuta zvijezda
- ✅ 🔴 Crveni krugovi = gradovi koji će biti poplavljivani
- ✅ 🟢 Zeleni krugovi = sigurni gradovi

## 📈 Detaljne Analize

![Analiza rizika](flood_analysis.png)

**4 panela s graficima:**
1. **Porast vode po državama** - Koliko bi se voda podigla u svakoj zemlji
2. **Trenutne nadmorske visine** - Referentne elevacije po državama
3. **Stupanj rizika** - Kategorije rizika (kritično, visoko, umjereno, nisko)
4. **Status gradova** - Detaljne informacije o 12 glavnih gradova

## ⚠️ Stupnjevi Rizika

| Stupanj | Porast vode | Zemlje | Opis |
|---------|-------------|--------|------|
| 🔴 **KRITIČNO** | > 40m | Irska, Danska, Engleska | Ekstremno visok porast vode |
| 🟠 **VISOKO** | 30-40m | Francuska, Njemačka | Važne mjere zaštite |
| 🟡 **UMJERENO** | 20-30m | Belgija, Holandija | Pojačan monitoring |
| 🟢 **NISKO** | < 20m | Ostalo | Minimalna opasnost |

## 🏙️ Status Gradova

### 🔴 Biti će Poplavljivani:

| Grad | Porast vode | Nadmorska v. |
|------|-------------|--------------|
| **Amsterdam** | +53m | 2m |
| **Rotterdam** | +53m | 2m |
| **Bremen** | +50m | 5m |
| **London** | +50m | 5m |
| **Dublin** | +45m | 10m |
| **Hamburg** | +45m | 10m |
| **Antwerp** | +52m | 3m |

### 🟢 Sigurni Gradovi:

| Grad | Nadmorska v. | Razlika |
|------|--------------|---------|
| **Brussels** | 65m | -10m |
| **Paris** | 35m | -20m |
| **Berlin** | 35m | -20m |
| **Copenhagen** | 5m | -50m |

## 🛠️ Tehnologija

- **Python 3.11**
- **Cartopy** - Kartografska vizualizacija
- **Matplotlib** - Grafici i analize
- **GeoPandas** - Rad sa geoprostornim podacima
- **Rasterio** - Rad sa elevation podacima

## 📦 Datoteke

- `flood_map.py` - Glavna Python skripta za generiranje vizualizacija
- `requirements.txt` - Python zavisnosti
- `flood_map.png` - Kartografska karta s gradovima
- `flood_analysis.png` - Detaljne analize i grafici
- `index.html` - Interaktivna HTML stranica (za lokalni server)
- `immowelt_scraper.py` - Scraper za Immowelt oglase (Playwright)
- `requirements-scraper.txt` - Zavisnosti za scraper
- `README.md` - Ovaj dokument

## 🚀 Pokretanje

```bash
# Instalacija zavisnosti
pip install -r requirements.txt

# Generiranje mapa
python3 flood_map.py

# Pregledavanje u browseru (na računalu)
python3 -m http.server 8000
# Otvori http://localhost:8000
```

## 📋 Legenda

```
🟦 Poplavljena područja (različite nijanse plave)
🟨 Kopnena područja
🟦 Voda/Ocean
⭐ Hannover (referentna točka, 55m)
🔴 Grad - biti će poplavljen
🟢 Grad - siguran
```

## 📌 Bilješke

- Hannover je postavljena kao referentna točka na nadmorskoj visini od **55 metara**
- Analiza koristi aproksimativne nadmorske visine po državama
- Simulacija je model koji pokazuje teoretski scenarij
- Sve državne granice su jasno vidljive na kartama

---

## 🏠 Immowelt Scraper (`immowelt_scraper.py`)

Alat za dohvat pojedinačnog oglasa s Immowelt-tipa portala koji blokiraju
"obične" HTTP klijente (requests/curl) detekcijom botova na razini CDN-a.

### Zašto obični `requests`/`curl` ne rade
Immowelt ne vraća sadržaj bez pravog preglednika: traži izvršavanje
JavaScripta (bot-challenge), realan otisak preglednika i renderira dio
sadržaja tek nakon JS-a. Zato koristimo **pravi Chromium (Playwright)** s
realnim otiskom umjesto da se pravimo da smo preglednik u zaglavljima.

### Kako zaobilazi blokadu
- Pravi Chromium engine (rješava JS/bot-challenge, ne samo UA provjeru)
- Njemačka lokalizacija `de-DE` + vremenska zona `Europe/Berlin`
- Realan User-Agent i `Accept-Language`/`Sec-Fetch-*` zaglavlja
- Uklanjanje automation-tragova (`navigator.webdriver`, plugins, chrome…)
- Čekanje `networkidle` + automatsko zatvaranje cookie/consent bannera
- Izvlačenje iz **strukturiranih** izvora (JSON-LD, `__NEXT_DATA__`) uz
  DOM-fallback → otporno na kozmetičke promjene stranice

### Instalacija i pokretanje
```bash
pip install -r requirements-scraper.txt
playwright install chromium          # na tvom računalu s normalnim internetom

python3 immowelt_scraper.py "https://www.immowelt.de/expose/<id>" -o oglas.json
python3 immowelt_scraper.py "<url>" --screenshot oglas.png --save-html oglas.html
python3 immowelt_scraper.py "<url>" --headful --delay 4   # debug / CAPTCHA
```

Rezultat je JSON s `json_ld_summary` (naslov, cijena, adresa, m², sobe),
punim `json_ld_raw`, `next_data_props` i `dom_fallback`.

### Napomene
- **Mrežno ograničenje:** ako okruženje (npr. CI/sandbox s egress-proxyjem)
  ne dopušta izlaz na `immowelt.de`, dohvat neće uspjeti bez obzira na
  skriptu — pokreni na računalu s normalnim pristupom internetu.
- **Odgovorno korištenje:** alat dohvaća **jedan** javni oglas uz pauze;
  poštuj Uvjete korištenja portala i ne koristi ga za masovno prikupljanje.
  Za teže blokade (CAPTCHA zid) koristi `--headful` i/ili rezidencijalni proxy.

---

**Generirano:** 2026-04-25  
**Analiza:** Severna Njemačka i susjedne zemlje
