# 🥫 Špajza — pametna lista za kupovinu

Aplikacija koja prati **navike potrošnje namirnica** u kućanstvu. Prvih par kupovina
unosiš ručno; nakon toga Špajza sama nudi što ti treba, koliko, kad i koliko će koštati.

Bez servera, bez registracije, bez vanjskih biblioteka — jedna statična stranica koja radi
i offline. Svi podaci ostaju u pregledniku (`localStorage`).

## Pokretanje

```bash
# najjednostavnije: otvori datoteku u pregledniku
xdg-open spajza/index.html      # macOS: open, Windows: start

# ili posluži lokalno (potrebno za instalaciju kao PWA i offline predmemoriju)
npx http-server spajza -p 8080
```

Na mobitelu: otvori stranicu i odaberi *Dodaj na početni zaslon* — aplikacija se ponaša
kao instalirana (manifest + service worker).

## Što radi

| Zaslon | Sadržaj |
|---|---|
| **Danas** | procjena sljedeće kupovine, podsjetnici za namirnice koje ističu, čipovi za dodavanje jednim dodirom, sažetak liste u izradi |
| **Lista** | prijedlozi kao kartice za slajdanje (desno = dodaj, lijevo = preskoči), brzi čipovi „već kupovano”, stavke s količinom i cijenom, procjena košarice, oznaka redovita/vanredna kupovina |
| **Špajza** | svi praćeni proizvodi, procijenjena zaliha, potrošnja mjesečno, prosječna i najniža cijena, povijest, ručni unos kupovine |
| **Izvještaj** | mjesečni trošak, po osobi i po kupovini, kretanje kroz 12 mjeseci, podjela po kategorijama, najveće stavke, potencijalna ušteda |
| **Postavke** | veličina kućanstva, koliko dana unaprijed podsjećati, obavijesti, izvoz/uvoz JSON-a, demo podaci |

Gumb **„Učitaj demo podatke”** generira 5 mjeseci realistične povijesti pa se sve funkcije
vide odmah, bez čekanja da se navika nakupi.

## Kako uči potrošnju

Svaka kupovina nekog proizvoda „traje” do sljedeće kupovine istog proizvoda. Iz tih razmaka
računa se dnevna potrošnja:

1. **Po ekvivalentu ukućana.** Svaka kupovina pamti koliko je članova tada imalo kućanstvo
   (dijete = 0,7 odrasle osobe). Uči se potrošnja *po osobi*, pa se skalira na trenutno
   stanje — dodaš li člana, predložene količine odmah rastu.
2. **Novije je važnije.** Težina opažanja pada s poluživotom od 120 dana, pa promjena
   navike (npr. prestanak pijenja soka) prevlada staru povijest.
3. **Vanredne kupovine ne kvare model.** Kupovina označena kao *vanredna* (gosti, roštilj)
   ulazi u učenje s težinom 0,35 — troši zalihu, ali ne definira naviku.
4. **Zaliha se simulira kroz povijest.** Svaka kupovina puni zalihu, vrijeme je prazni;
   iz preostale zalihe i dnevne potrošnje slijedi datum kad će nestati.
5. **Kapacitet skladišta** je ručno zadan ili procijenjen iz najveće viđene zalihe.
   Prijedlog nikad ne premašuje slobodni prostor, a stavka koja bi ga premašila se označi.
6. **Pouzdanost** (`procjena → niska → srednja → visoka`) ovisi o broju razmaka i njihovom
   rasapu, pa se vidi kojem prijedlogu vjerovati.

Dok proizvod nema povijesti, koristi se polazna procjena iz ugrađenog kataloga
(~70 uobičajenih namirnica s tipičnim ciklusom i cijenom).

Prijedlog dolazi na listu kad zaliha pada ispod horizonta = *naučeni ritam kupovine × 1,3*
plus dani ranog upozorenja. Predložena količina pokriva taj horizont, zaokružena na cijela
pakiranja.

## Cijene i košarica

Za svaki proizvod pamte se sve plaćene jedinične cijene:

- **Procjena košarice** koristi prosjek s naglaskom na novije cijene (poluživot 180 dana).
- **Najniža košarica** zbraja najniže zabilježene cijene — prikazuje se kao primjer koliko
  bi ista košarica stajala uz najbolje cijene.
- Mjesečni izvještaj istu razliku prikazuje kao ostvarivu uštedu.

## Podsjetnici

Na zaslonu *Danas* uvijek stoji popis onoga što ističe. Ako se u postavkama uključe
obavijesti preglednika, Špajza jednom dnevno pri otvaranju javi što treba nadopuniti
(bez servera nema push obavijesti dok je aplikacija zatvorena).

## Struktura

```
spajza/
├── index.html            # ljuska aplikacije
├── manifest.webmanifest  # PWA
├── sw.js                 # offline predmemorija
├── css/app.css           # stilovi (svijetla i tamna tema)
└── js/
    ├── util.js           # datumi, brojevi, DOM, swipe gesta
    ├── catalog.js        # polazni katalog namirnica i kategorije
    ├── store.js          # model podataka i localStorage
    ├── engine.js         # učenje potrošnje, zalihe, cijene, izvještaji
    ├── demo.js           # generator demo povijesti
    ├── ui.js             # okvir sučelja (zasloni, dijalozi, grafovi)
    ├── screens.js        # pet zaslona i sve akcije
    └── app.js            # pokretanje
```

## Podaci

Sve je lokalno. *Postavke → Izvezi JSON* daje cjelovitu kopiju (proizvodi, kupovine, liste,
postavke) za prijenos na drugi uređaj ili sigurnosnu kopiju.

## Moguća proširenja

- skeniranje računa (OCR) za automatski unos cijena i količina
- dijeljenje liste među članovima kućanstva (zahtijeva server)
- usporedba cijena po trgovinama i prijedlog gdje kupiti
- rok trajanja i upozorenje na bacanje hrane
