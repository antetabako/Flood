/* Špajza — polazni katalog namirnica.
   cycle = koliko dana jedno pakiranje traje dvočlanom kućanstvu (polazna procjena
           dok aplikacija ne nauči stvarnu potrošnju iz kupovina)
   price = orijentacijska cijena po mjernoj jedinici (EUR) */
(function (global) {
  'use strict';

  var CATEGORIES = [
    { id: 'mlijecno', name: 'Mliječno i jaja', icon: '🥛' },
    { id: 'meso', name: 'Meso i riba', icon: '🍗' },
    { id: 'voce', name: 'Voće i povrće', icon: '🥕' },
    { id: 'pekara', name: 'Pekara', icon: '🍞' },
    { id: 'osnovno', name: 'Osnovne namirnice', icon: '🍚' },
    { id: 'smrznuto', name: 'Smrznuto', icon: '🧊' },
    { id: 'grickalice', name: 'Slatko i slano', icon: '🍫' },
    { id: 'pice', name: 'Piće', icon: '🧃' },
    { id: 'higijena', name: 'Higijena', icon: '🧴' },
    { id: 'kucanstvo', name: 'Kućanstvo', icon: '🧽' }
  ];

  var CATALOG = [
    // mliječno
    { name: 'Mlijeko 1 l', cat: 'mlijecno', unit: 'kom', pack: 2, cycle: 4, price: 1.09 },
    { name: 'Jogurt 1 kg', cat: 'mlijecno', unit: 'kom', pack: 1, cycle: 6, price: 1.99 },
    { name: 'Jaja 10 kom', cat: 'mlijecno', unit: 'pak', pack: 1, cycle: 9, price: 2.79 },
    { name: 'Maslac 250 g', cat: 'mlijecno', unit: 'kom', pack: 1, cycle: 18, price: 3.29 },
    { name: 'Sir gauda', cat: 'mlijecno', unit: 'kg', pack: 0.3, cycle: 12, price: 9.90 },
    { name: 'Svježi sir', cat: 'mlijecno', unit: 'kom', pack: 1, cycle: 8, price: 1.85 },
    { name: 'Vrhnje za kuhanje', cat: 'mlijecno', unit: 'kom', pack: 1, cycle: 14, price: 1.35 },
    // meso i riba
    { name: 'Pileća prsa', cat: 'meso', unit: 'kg', pack: 0.8, cycle: 7, price: 7.49 },
    { name: 'Mljeveno meso', cat: 'meso', unit: 'kg', pack: 0.5, cycle: 10, price: 8.90 },
    { name: 'Svinjski odrezak', cat: 'meso', unit: 'kg', pack: 0.6, cycle: 12, price: 7.90 },
    { name: 'Šunka narezak', cat: 'meso', unit: 'kg', pack: 0.2, cycle: 7, price: 12.90 },
    { name: 'Tuna konzerva', cat: 'meso', unit: 'kom', pack: 3, cycle: 20, price: 1.49 },
    { name: 'Riba smrznuta', cat: 'meso', unit: 'kg', pack: 0.4, cycle: 21, price: 9.50 },
    // voće i povrće
    { name: 'Banane', cat: 'voce', unit: 'kg', pack: 1, cycle: 6, price: 1.49 },
    { name: 'Jabuke', cat: 'voce', unit: 'kg', pack: 1.5, cycle: 8, price: 1.69 },
    { name: 'Limun', cat: 'voce', unit: 'kg', pack: 0.5, cycle: 14, price: 2.49 },
    { name: 'Krumpir', cat: 'voce', unit: 'kg', pack: 3, cycle: 16, price: 0.99 },
    { name: 'Luk', cat: 'voce', unit: 'kg', pack: 1, cycle: 18, price: 1.19 },
    { name: 'Češnjak', cat: 'voce', unit: 'kom', pack: 2, cycle: 25, price: 0.79 },
    { name: 'Rajčica', cat: 'voce', unit: 'kg', pack: 1, cycle: 6, price: 2.29 },
    { name: 'Krastavac', cat: 'voce', unit: 'kom', pack: 2, cycle: 6, price: 0.89 },
    { name: 'Mrkva', cat: 'voce', unit: 'kg', pack: 1, cycle: 12, price: 1.09 },
    { name: 'Salata', cat: 'voce', unit: 'kom', pack: 1, cycle: 5, price: 1.29 },
    { name: 'Paprika', cat: 'voce', unit: 'kg', pack: 0.5, cycle: 8, price: 2.99 },
    // pekara
    { name: 'Kruh', cat: 'pekara', unit: 'kom', pack: 1, cycle: 2, price: 1.29 },
    { name: 'Peciva', cat: 'pekara', unit: 'kom', pack: 4, cycle: 4, price: 0.45 },
    { name: 'Tost kruh', cat: 'pekara', unit: 'kom', pack: 1, cycle: 8, price: 1.79 },
    // osnovne
    { name: 'Tjestenina', cat: 'osnovno', unit: 'pak', pack: 2, cycle: 10, price: 1.19 },
    { name: 'Riža', cat: 'osnovno', unit: 'kg', pack: 1, cycle: 24, price: 1.99 },
    { name: 'Brašno', cat: 'osnovno', unit: 'kg', pack: 1, cycle: 28, price: 0.99 },
    { name: 'Šećer', cat: 'osnovno', unit: 'kg', pack: 1, cycle: 35, price: 1.29 },
    { name: 'Sol', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 90, price: 0.69 },
    { name: 'Ulje suncokretovo 1 l', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 20, price: 1.89 },
    { name: 'Maslinovo ulje', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 60, price: 8.90 },
    { name: 'Ocat', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 70, price: 0.99 },
    { name: 'Pasirana rajčica', cat: 'osnovno', unit: 'kom', pack: 2, cycle: 12, price: 1.09 },
    { name: 'Kava mljevena', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 16, price: 4.49 },
    { name: 'Čaj', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 45, price: 2.19 },
    { name: 'Med', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 60, price: 6.90 },
    { name: 'Zobene pahuljice', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 21, price: 1.59 },
    { name: 'Grah/leća', cat: 'osnovno', unit: 'kom', pack: 1, cycle: 30, price: 1.99 },
    // smrznuto
    { name: 'Smrznuto povrće', cat: 'smrznuto', unit: 'kom', pack: 2, cycle: 14, price: 1.79 },
    { name: 'Pomfrit smrznuti', cat: 'smrznuto', unit: 'kom', pack: 1, cycle: 21, price: 2.29 },
    { name: 'Sladoled', cat: 'smrznuto', unit: 'kom', pack: 1, cycle: 18, price: 3.49 },
    // slatko i slano
    { name: 'Čokolada', cat: 'grickalice', unit: 'kom', pack: 2, cycle: 8, price: 1.59 },
    { name: 'Keksi', cat: 'grickalice', unit: 'kom', pack: 2, cycle: 10, price: 1.29 },
    { name: 'Čips', cat: 'grickalice', unit: 'kom', pack: 1, cycle: 12, price: 1.99 },
    { name: 'Kikiriki/orašasti', cat: 'grickalice', unit: 'kom', pack: 1, cycle: 16, price: 2.79 },
    // piće
    { name: 'Voda 1,5 l', cat: 'pice', unit: 'kom', pack: 6, cycle: 8, price: 0.59 },
    { name: 'Sok 1 l', cat: 'pice', unit: 'kom', pack: 2, cycle: 9, price: 1.39 },
    { name: 'Pivo 0,5 l', cat: 'pice', unit: 'kom', pack: 6, cycle: 12, price: 1.19 },
    { name: 'Vino', cat: 'pice', unit: 'kom', pack: 1, cycle: 20, price: 5.90 },
    { name: 'Mineralna voda', cat: 'pice', unit: 'kom', pack: 6, cycle: 12, price: 0.69 },
    // higijena
    { name: 'Toaletni papir 10/1', cat: 'higijena', unit: 'pak', pack: 1, cycle: 24, price: 4.49 },
    { name: 'Pasta za zube', cat: 'higijena', unit: 'kom', pack: 1, cycle: 40, price: 2.49 },
    { name: 'Šampon', cat: 'higijena', unit: 'kom', pack: 1, cycle: 45, price: 3.49 },
    { name: 'Gel za tuširanje', cat: 'higijena', unit: 'kom', pack: 1, cycle: 30, price: 2.79 },
    { name: 'Sapun za ruke', cat: 'higijena', unit: 'kom', pack: 1, cycle: 40, price: 1.99 },
    { name: 'Papirnati ručnici', cat: 'higijena', unit: 'pak', pack: 1, cycle: 20, price: 2.29 },
    // kućanstvo
    { name: 'Deterdžent za rublje', cat: 'kucanstvo', unit: 'kom', pack: 1, cycle: 45, price: 7.90 },
    { name: 'Omekšivač', cat: 'kucanstvo', unit: 'kom', pack: 1, cycle: 50, price: 3.29 },
    { name: 'Deterdžent za suđe', cat: 'kucanstvo', unit: 'kom', pack: 1, cycle: 35, price: 2.19 },
    { name: 'Tablete za perilicu', cat: 'kucanstvo', unit: 'pak', pack: 1, cycle: 50, price: 8.90 },
    { name: 'Vrećice za smeće', cat: 'kucanstvo', unit: 'pak', pack: 1, cycle: 30, price: 2.49 },
    { name: 'Spužve za suđe', cat: 'kucanstvo', unit: 'pak', pack: 1, cycle: 40, price: 1.49 },
    { name: 'Alu folija / papir za pečenje', cat: 'kucanstvo', unit: 'kom', pack: 1, cycle: 60, price: 1.99 }
  ];

  function catName(id) {
    var c = CATEGORIES.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : 'Ostalo';
  }
  function catIcon(id) {
    var c = CATEGORIES.filter(function (x) { return x.id === id; })[0];
    return c ? c.icon : '🛒';
  }
  /* Pogodi kategoriju/jedinicu za ručno upisan naziv iz kataloga. */
  function guess(name) {
    var n = String(name).toLowerCase().trim();
    var hit = CATALOG.filter(function (p) {
      var pn = p.name.toLowerCase();
      return pn === n || pn.indexOf(n) === 0 || n.indexOf(pn.split(' ')[0]) === 0;
    })[0];
    return hit || null;
  }

  global.CAT = {
    CATEGORIES: CATEGORIES, CATALOG: CATALOG,
    catName: catName, catIcon: catIcon, guess: guess
  };
})(window);
