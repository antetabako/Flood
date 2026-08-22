/* Špajza — motor za učenje potrošnje, procjenu zaliha, cijena i izvještaje.

   Ideja: svaka kupovina nekog proizvoda "traje" do sljedeće kupovine istog
   proizvoda. Iz tih razmaka učimo dnevnu potrošnju po ekvivalentu ukućana,
   pa je skaliramo na trenutnu veličinu kućanstva. Novije kupovine imaju veću
   težinu (poluživot 120 dana), a vanredne kupovine manju (ne opisuju naviku). */
(function (global) {
  'use strict';

  var HALFLIFE = 120;      // dana — koliko brzo stara opažanja gube na težini
  var EXTRA_W = 0.35;      // težina vanredne kupovine pri učenju navike
  var MAX_GAP = 400;       // dana — razmaci veći od ovoga se ignoriraju

  /* Kupovine istog proizvoda istog dana tretiramo kao jedan događaj. */
  function events(productId) {
    var raw = Store.purchases(productId);
    var out = [];
    raw.forEach(function (b) {
      var last = out[out.length - 1];
      if (last && last.date === b.date) {
        var totalQty = last.qty + b.qty;
        last.unitPrice = totalQty ? (last.unitPrice * last.qty + b.unitPrice * b.qty) / totalQty : b.unitPrice;
        last.qty = totalQty;
        if (b.kind === 'extra') last.kind = last.kind === 'regular' ? 'mixed' : last.kind;
      } else {
        out.push({ date: b.date, qty: b.qty, unitPrice: b.unitPrice, kind: b.kind, persons: b.persons || 2 });
      }
    });
    return out;
  }

  /* ---------- cijene ---------- */
  function priceStats(productId) {
    var p = Store.product(productId);
    var ev = events(productId).filter(function (e) { return e.unitPrice > 0; });
    if (!ev.length) {
      var hint = p ? p.priceHint || 0 : 0;
      return { avg: hint, min: hint ? U.round2(hint * 0.88) : 0, max: hint, last: hint, n: 0, estimated: true };
    }
    var prices = ev.map(function (e) { return e.unitPrice; });
    // prosjek s naglaskom na novije cijene
    var wSum = 0, wAvg = 0, today = U.today();
    ev.forEach(function (e) {
      var w = Math.pow(0.5, U.daysBetween(e.date, today) / 180);
      wSum += w; wAvg += w * e.unitPrice;
    });
    return {
      avg: U.round2(wSum ? wAvg / wSum : prices[prices.length - 1]),
      min: U.round2(Math.min.apply(null, prices)),
      max: U.round2(Math.max.apply(null, prices)),
      last: U.round2(prices[prices.length - 1]),
      n: prices.length,
      estimated: false
    };
  }

  /* ---------- potrošnja ---------- */
  function consumption(productId) {
    var p = Store.product(productId);
    if (!p) return null;
    var ev = events(productId);
    var pers = Store.persons();
    var today = U.today();
    var rates = [], weights = [];

    for (var i = 0; i < ev.length - 1; i++) {
      var gap = U.daysBetween(ev[i].date, ev[i + 1].date);
      if (gap < 1 || gap > MAX_GAP) continue;
      var perPerson = (ev[i].qty / gap) / (ev[i].persons || pers);
      var age = U.daysBetween(ev[i + 1].date, today);
      var w = Math.pow(0.5, Math.max(0, age) / HALFLIFE) * (ev[i].kind === 'regular' ? 1 : EXTRA_W);
      rates.push(perPerson);
      weights.push(w);
    }

    var learned = rates.length > 0 && U.sum(weights) > 0.05;
    var ratePerPerson;
    if (learned) {
      ratePerPerson = U.sum(rates.map(function (r, k) { return r * weights[k]; })) / U.sum(weights);
    } else {
      // polazna procjena iz kataloga: jedno pakiranje traje `cycleHint` dana dvočlanom kućanstvu
      ratePerPerson = p.pack / Math.max(1, p.cycleHint) / 2;
    }
    var rate = Math.max(1e-6, ratePerPerson * pers);

    // koliko su opažanja usklađena (manji rasap = veće povjerenje)
    var cv = null;
    if (rates.length >= 2) {
      var mean = U.sum(rates) / rates.length;
      var varr = U.sum(rates.map(function (r) { return (r - mean) * (r - mean); })) / rates.length;
      cv = mean > 0 ? Math.sqrt(varr) / mean : null;
    }
    var confidence = !learned ? 'procjena'
      : rates.length >= 4 && cv !== null && cv < 0.45 ? 'visoka'
        : rates.length >= 3 ? 'srednja' : 'niska';

    var st = stockAt(ev, rate, today);
    var capacity = capacityOf(p, ev);
    var daysLeft = st > 0 ? st / rate : (ev.length ? -U.daysBetween(outDateOf(ev, rate), today) : null);

    return {
      product: p,
      rate: rate,                                   // jedinica dnevno, trenutno kućanstvo
      ratePerPerson: ratePerPerson,
      perMonth: rate * 30.4,
      packCycle: p.pack / rate,                     // koliko dana traje jedno pakiranje
      n: ev.length,
      intervals: rates.length,
      learned: learned,
      confidence: confidence,
      cv: cv,
      last: ev.length ? ev[ev.length - 1] : null,
      first: ev.length ? ev[0] : null,
      stock: U.round2(st),
      capacity: capacity,
      fill: capacity ? U.clamp(st / capacity, 0, 1) : 0,
      daysLeft: daysLeft === null ? null : Math.round(daysLeft * 10) / 10,
      outDate: ev.length ? U.addDays(today, daysLeft || 0) : null
    };
  }

  /* Simulacija zalihe kroz povijest: svaka kupovina puni, vrijeme prazni. */
  function stockAt(ev, rate, when) {
    if (!ev.length) return 0;
    var stock = 0, prev = ev[0].date;
    ev.forEach(function (e) {
      stock = Math.max(0, stock - rate * U.daysBetween(prev, e.date)) + e.qty;
      prev = e.date;
    });
    return Math.max(0, stock - rate * Math.max(0, U.daysBetween(prev, when)));
  }
  function outDateOf(ev, rate) {
    if (!ev.length) return null;
    var last = ev[ev.length - 1];
    return U.addDays(last.date, last.qty / rate);
  }

  /* Kapacitet skladišta: ručno zadan, inače najveća viđena zaliha uvećana za rezervu. */
  function capacityOf(p, ev) {
    if (p.capacity > 0) return p.capacity;
    var maxQty = ev.length ? Math.max.apply(null, ev.map(function (e) { return e.qty; })) : p.pack;
    return U.round2(Math.max(p.pack, maxQty) * 2);
  }

  /* ---------- ritam kupovine ---------- */
  function tripInterval() {
    var done = Store.state.lists
      .filter(function (l) { return l.status === 'done' && l.kind === 'regular'; })
      .map(function (l) { return l.date; })
      .sort();
    if (done.length < 2) return 7;
    var gaps = [];
    for (var i = 1; i < done.length; i++) {
      var g = U.daysBetween(done[i - 1], done[i]);
      if (g >= 1 && g <= 60) gaps.push(g);
    }
    if (!gaps.length) return 7;
    gaps.sort(function (a, b) { return a - b; });
    return gaps[Math.floor(gaps.length / 2)];
  }
  function coverDays() {
    var h = Store.state.household;
    if (h.coverDays > 0) return h.coverDays;
    return U.clamp(Math.round(tripInterval() * 1.3), 4, 21);
  }
  function nextTripDate() {
    var done = Store.state.lists
      .filter(function (l) { return l.status === 'done'; })
      .map(function (l) { return l.date; }).sort();
    if (!done.length) return null;
    return U.addDays(done[done.length - 1], tripInterval());
  }

  /* ---------- prijedlozi ---------- */
  function suggestedQty(cons) {
    var p = cons.product;
    var horizon = coverDays() + Store.state.household.reminderLeadDays;
    var need = cons.rate * horizon - cons.stock;
    var packs = Math.max(1, Math.ceil(need / p.pack));
    var qty = packs * p.pack;
    var room = Math.max(p.pack, cons.capacity - cons.stock);
    return U.round2(Math.min(qty, room));
  }

  function suggestions(opts) {
    opts = opts || {};
    var today = U.today();
    var lead = Store.state.household.reminderLeadDays;
    var horizon = coverDays() + lead;
    var active = Store.activeList();
    var onList = {};
    if (active) active.items.forEach(function (i) { onList[i.productId] = true; });

    var out = [];
    Store.products().forEach(function (p) {
      var snoozeUntil = Store.state.snoozed[p.id];
      if (!opts.all && snoozeUntil && snoozeUntil > today) return;
      if (!opts.includeListed && onList[p.id]) return;
      var c = consumption(p.id);
      if (!c) return;
      if (!c.n && !p.essential) return;               // bez ijedne kupovine ne nagađamo
      var dl = c.daysLeft === null ? 0 : c.daysLeft;
      if (!opts.all && dl > horizon) return;

      var status = dl <= 0 ? 'out' : (dl <= lead ? 'soon' : 'plan');
      var ps = priceStats(p.id);
      var qty = suggestedQty(c);
      out.push({
        product: p, cons: c, price: ps, qty: qty, status: status,
        daysLeft: dl,
        urgency: (horizon - dl) / horizon + (p.essential ? 0.15 : 0) +
          (c.confidence === 'visoka' ? 0.05 : 0),
        estCost: U.round2(qty * (ps.avg || p.priceHint || 0))
      });
    });
    out.sort(function (a, b) { return b.urgency - a.urgency; });
    return out;
  }

  /* Proizvodi koje smo prije kupovali, a sad nisu hitni — za "slajdanje" i čipove. */
  function recentlyBought(limit) {
    var seen = {}, out = [];
    Store.purchases().slice().reverse().forEach(function (b) {
      if (seen[b.productId]) return;
      seen[b.productId] = true;
      var p = Store.product(b.productId);
      if (!p || p.archived) return;
      out.push({ product: p, lastDate: b.date, cons: consumption(p.id) });
    });
    return limit ? out.slice(0, limit) : out;
  }

  /* ---------- košarica ---------- */
  function basket(items) {
    var avg = 0, min = 0, max = 0, unknown = 0;
    (items || []).forEach(function (it) {
      var p = Store.product(it.productId);
      if (!p) return;
      var ps = priceStats(it.productId);
      var unit = it.unitPrice !== null && it.unitPrice !== undefined && it.unitPrice !== ''
        ? +it.unitPrice : ps.avg;
      if (!unit) unknown++;
      avg += it.qty * (unit || 0);
      min += it.qty * (ps.min || unit || 0);
      max += it.qty * (ps.max || unit || 0);
    });
    return {
      avg: U.round2(avg), min: U.round2(min), max: U.round2(max),
      savings: U.round2(avg - min), unknown: unknown
    };
  }

  /* ---------- izvještaji ---------- */
  function monthKeys(n) {
    var keys = [], d = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var x = new Date(d.getFullYear(), d.getMonth() - i, 1);
      keys.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'));
    }
    return keys;
  }

  function report(ymKey) {
    var all = Store.purchases().filter(function (b) { return U.ym(b.date) === ymKey; });
    var total = 0, regular = 0, extra = 0, minTotal = 0;
    var byCat = {}, byProd = {}, trips = {};

    all.forEach(function (b) {
      var p = Store.product(b.productId);
      if (!p) return;
      var line = b.qty * b.unitPrice;
      total += line;
      if (b.kind === 'extra') extra += line; else regular += line;
      minTotal += b.qty * (priceStats(b.productId).min || b.unitPrice);
      byCat[p.cat] = (byCat[p.cat] || 0) + line;
      if (!byProd[p.id]) byProd[p.id] = { product: p, spent: 0, qty: 0, times: 0 };
      byProd[p.id].spent += line;
      byProd[p.id].qty += b.qty;
      byProd[p.id].times++;
      trips[b.listId || b.date] = true;
    });

    var tripCount = Object.keys(trips).length;
    var pers = Store.persons();
    var cats = Object.keys(byCat).map(function (k) {
      return { cat: k, name: CAT.catName(k), icon: CAT.catIcon(k), spent: U.round2(byCat[k]) };
    }).sort(function (a, b) { return b.spent - a.spent; });
    var top = Object.keys(byProd).map(function (k) { return byProd[k]; })
      .sort(function (a, b) { return b.spent - a.spent; });

    return {
      ym: ymKey,
      label: U.ymLabel(ymKey + '-01'),
      total: U.round2(total),
      regular: U.round2(regular),
      extra: U.round2(extra),
      minTotal: U.round2(minTotal),
      savings: U.round2(total - minTotal),
      trips: tripCount,
      avgTrip: tripCount ? U.round2(total / tripCount) : 0,
      perPerson: U.round2(total / pers),
      perDay: U.round2(total / 30.4),
      items: all.length,
      categories: cats,
      top: top
    };
  }

  function series(n) {
    return monthKeys(n || 12).map(function (k) {
      var r = report(k);
      return { ym: k, label: U.ymShort(k + '-01'), total: r.total, regular: r.regular, extra: r.extra };
    });
  }

  /* Očekivani mjesečni trošak iz naučene potrošnje (neovisno o povijesti računa). */
  function forecastMonthly() {
    var total = 0;
    Store.products().forEach(function (p) {
      var c = consumption(p.id);
      if (!c || !c.n) return;
      total += c.perMonth * (priceStats(p.id).avg || p.priceHint || 0);
    });
    return U.round2(total);
  }

  global.Engine = {
    events: events, priceStats: priceStats, consumption: consumption,
    capacityOf: capacityOf, tripInterval: tripInterval, coverDays: coverDays,
    nextTripDate: nextTripDate, suggestions: suggestions, suggestedQty: suggestedQty,
    recentlyBought: recentlyBought, basket: basket, report: report, series: series,
    monthKeys: monthKeys, forecastMonthly: forecastMonthly
  };
})(window);
