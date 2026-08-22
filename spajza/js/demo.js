/* Špajza — generator demo povijesti (5 mjeseci kupovina) da se odmah vidi
   kako izgledaju prijedlozi, podsjetnici i izvještaji. */
(function (global) {
  'use strict';

  function rng(seed) {
    var s = seed || 42;
    return function () {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  var PICK = [
    'Mlijeko 1 l', 'Jogurt 1 kg', 'Jaja 10 kom', 'Maslac 250 g', 'Sir gauda', 'Vrhnje za kuhanje',
    'Pileća prsa', 'Mljeveno meso', 'Šunka narezak', 'Tuna konzerva',
    'Banane', 'Jabuke', 'Krumpir', 'Luk', 'Rajčica', 'Mrkva', 'Salata', 'Paprika',
    'Kruh', 'Peciva', 'Tost kruh',
    'Tjestenina', 'Riža', 'Brašno', 'Šećer', 'Ulje suncokretovo 1 l', 'Pasirana rajčica',
    'Kava mljevena', 'Zobene pahuljice',
    'Smrznuto povrće', 'Čokolada', 'Keksi', 'Čips',
    'Voda 1,5 l', 'Sok 1 l', 'Pivo 0,5 l',
    'Toaletni papir 10/1', 'Pasta za zube', 'Šampon', 'Papirnati ručnici',
    'Deterdžent za rublje', 'Deterdžent za suđe', 'Vrećice za smeće'
  ];

  var ESSENTIAL = { 'Mlijeko 1 l': 1, 'Kruh': 1, 'Jaja 10 kom': 1, 'Kava mljevena': 1, 'Toaletni papir 10/1': 1 };

  function generate(months) {
    var rand = rng(20260822);
    var days = Math.round((months || 5) * 30.4);
    var start = U.addDays(U.today(), -days);
    var persons = Store.persons();

    Store.update(function (s) {
      s.products = [];
      s.purchases = [];
      s.lists = [];
      s.snoozed = {};

      var sim = [];
      PICK.forEach(function (name) {
        var c = CAT.CATALOG.filter(function (x) { return x.name === name; })[0];
        if (!c) return;
        var p = {
          id: U.uid('p'), name: c.name, cat: c.cat, unit: c.unit, pack: c.pack,
          cycleHint: c.cycle, priceHint: c.price, capacity: 0,
          essential: !!ESSENTIAL[c.name], archived: false, createdAt: start
        };
        s.products.push(p);
        // stvarna potrošnja kućanstva: katalog ±20 %, skalirano brojem ukućana
        var rate = (c.pack / c.cycle / 2) * persons * (0.8 + rand() * 0.4);
        sim.push({ p: p, rate: rate, stock: c.pack * (0.3 + rand() * 0.7) });
      });

      var date = start;
      var prev = start;
      var lastExtra = null;

      while (U.daysBetween(date, U.today()) >= 0) {
        var gap = 5 + Math.round(rand() * 4);           // kupovina svakih 5–9 dana
        var next = U.addDays(date, gap);
        // povremeno vanredna kupovina (gosti, roštilj), ali ne prečesto
        var isExtra = rand() < 0.22 && (!lastExtra || U.daysBetween(lastExtra, date) > 26);
        var list = {
          id: U.uid('l'),
          name: isExtra ? 'Vanredna kupovina' : 'Tjedna kupovina',
          date: date,
          kind: isExtra ? 'extra' : 'regular',
          status: 'done',
          items: [],
          store: ['Konzum', 'Lidl', 'Plodine', 'Kaufland'][Math.floor(rand() * 4)],
          total: 0
        };
        if (isExtra) lastExtra = date;

        var total = 0;
        sim.forEach(function (x) {
          // potrošnja od prošle kupovine
          x.stock = Math.max(0, x.stock - x.rate * U.daysBetween(prev, date));
          var horizon = gap + 5;              // kupuje se s malom rezervom
          var need = x.rate * horizon - x.stock;
          var wantsExtra = isExtra && ['pice', 'grickalice', 'meso'].indexOf(x.p.cat) >= 0 && rand() < 0.65;
          if (need <= 0 && !wantsExtra) return;
          if (!wantsExtra && rand() < 0.06) return;      // ponekad se nešto zaboravi
          var packs = Math.max(1, Math.ceil(need / x.p.pack)) + (wantsExtra ? 2 : 0);
          var qty = U.round2(packs * x.p.pack);
          var discount = rand() < 0.15 ? 0.80 + rand() * 0.12 : 1;   // povremena akcija
          var price = U.round2(x.p.priceHint * (0.96 + rand() * 0.09) * discount);
          x.stock += qty;
          total += qty * price;
          list.items.push({ productId: x.p.id, qty: qty, unitPrice: price, checked: true });
          s.purchases.push({
            id: U.uid('b'), productId: x.p.id, listId: list.id, date: date,
            qty: qty, unitPrice: price, kind: list.kind, persons: U.round2(persons)
          });
        });

        list.total = U.round2(total);
        if (list.items.length) s.lists.push(list);
        prev = date;
        date = next;
      }

      s.onboarded = true;
      return s;
    });
  }

  global.Demo = { generate: generate };
})(window);
