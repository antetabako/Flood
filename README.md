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

**Generirano:** 2026-04-25  
**Analiza:** Severna Njemačka i susjedne zemlje

---

## 🥫 Špajza — pametna lista za kupovinu

Uz karte poplava, repozitorij sadrži i zasebnu aplikaciju u mapi [`spajza/`](spajza/):
offline web-aplikacija koja prati potrošnju namirnica u kućanstvu, sama predlaže shopping
listu, podsjeća na nadopunu, procjenjuje cijenu košarice i radi mjesečne izvještaje.

```bash
npx http-server spajza -p 8080   # ili samo otvori spajza/index.html
```

Detalji i opis algoritma: [`spajza/README.md`](spajza/README.md).
