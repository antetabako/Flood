/* Špajza — trajna pohrana stanja (localStorage) i osnovne operacije nad modelom. */
(function (global) {
  'use strict';

  var KEY = 'spajza.state.v1';
  var listeners = [];
  var state = null;

  function defaults() {
    return {
      version: 1,
      createdAt: U.today(),
      household: {
        name: 'Moje kućanstvo',
        adults: 2,
        children: 0,
        currency: '€',
        reminderLeadDays: 3,   // koliko dana unaprijed javljamo da nešto ističe
        coverDays: 0,          // 0 = nauči iz razmaka između kupovina
        notifications: false
      },
      products: [],
      purchases: [],
      lists: [],
      snoozed: {},             // productId -> ISO datum do kojeg ne predlažemo
      onboarded: false
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      state = raw ? JSON.parse(raw) : defaults();
    } catch (e) {
      state = defaults();
    }
    // blaga migracija: nadopuni polja koja fale
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (state[k] === undefined) state[k] = d[k]; });
    Object.keys(d.household).forEach(function (k) {
      if (state.household[k] === undefined) state.household[k] = d.household[k];
    });
    return state;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Spremanje nije uspjelo:', e);
    }
  }

  function on(fn) { listeners.push(fn); }
  function emit() { listeners.forEach(function (f) { f(state); }); }
  function update(fn) {
    var r = fn(state);
    save();
    emit();
    return r;
  }

  /* Ekvivalent odraslih ukućana — dijete troši oko 70 % odrasle porcije. */
  function persons(h) {
    h = h || state.household;
    return Math.max(1, (+h.adults || 0) + 0.7 * (+h.children || 0));
  }

  /* ---------- proizvodi ---------- */
  function products(includeArchived) {
    return state.products.filter(function (p) { return includeArchived || !p.archived; });
  }
  function product(id) {
    return state.products.filter(function (p) { return p.id === id; })[0] || null;
  }
  function findProductByName(name) {
    var n = String(name).toLowerCase().trim();
    return state.products.filter(function (p) { return p.name.toLowerCase() === n; })[0] || null;
  }
  function addProduct(data) {
    return update(function (s) {
      var existing = findProductByName(data.name);
      if (existing) return existing;
      var hint = CAT.guess(data.name);
      var p = {
        id: U.uid('p'),
        name: String(data.name).trim(),
        cat: data.cat || (hint && hint.cat) || 'osnovno',
        unit: data.unit || (hint && hint.unit) || 'kom',
        pack: +data.pack || (hint && hint.pack) || 1,
        cycleHint: +data.cycleHint || (hint && hint.cycle) || 14,
        priceHint: +data.priceHint || (hint && hint.price) || 0,
        capacity: +data.capacity || 0,       // 0 = izračunaj iz povijesti
        essential: !!data.essential,
        archived: false,
        createdAt: U.today()
      };
      s.products.push(p);
      return p;
    });
  }
  function updateProduct(id, patch) {
    return update(function () {
      var p = product(id);
      if (p) Object.keys(patch).forEach(function (k) { p[k] = patch[k]; });
      return p;
    });
  }
  function removeProduct(id) {
    update(function (s) {
      s.products = s.products.filter(function (p) { return p.id !== id; });
      s.purchases = s.purchases.filter(function (b) { return b.productId !== id; });
      s.lists.forEach(function (l) {
        l.items = l.items.filter(function (i) { return i.productId !== id; });
      });
    });
  }

  /* ---------- liste ---------- */
  function lists() {
    return state.lists.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  function list(id) {
    return state.lists.filter(function (l) { return l.id === id; })[0] || null;
  }
  function activeList() {
    return state.lists.filter(function (l) { return l.status === 'draft'; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0] || null;
  }
  function createList(opts) {
    opts = opts || {};
    return update(function (s) {
      var l = {
        id: U.uid('l'),
        name: opts.name || 'Kupovina ' + U.fmtDate(U.today()),
        date: opts.date || U.today(),
        kind: opts.kind || 'regular',     // 'regular' = redovita, 'extra' = vanredna
        status: 'draft',
        items: [],
        store: opts.store || '',
        total: 0
      };
      s.lists.push(l);
      return l;
    });
  }
  function ensureActiveList() {
    return activeList() || createList();
  }
  function addToList(listId, productId, qty) {
    return update(function () {
      var l = list(listId), p = product(productId);
      if (!l || !p) return null;
      var it = l.items.filter(function (i) { return i.productId === productId; })[0];
      if (it) { it.qty = U.round2(it.qty + (qty || p.pack)); return it; }
      it = { productId: productId, qty: U.round2(qty || p.pack), unitPrice: null, checked: true };
      l.items.push(it);
      return it;
    });
  }
  function updateListItem(listId, productId, patch) {
    update(function () {
      var l = list(listId);
      if (!l) return;
      var it = l.items.filter(function (i) { return i.productId === productId; })[0];
      if (it) Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
    });
  }
  function removeFromList(listId, productId) {
    update(function () {
      var l = list(listId);
      if (l) l.items = l.items.filter(function (i) { return i.productId !== productId; });
    });
  }
  function removeList(id) {
    update(function (s) {
      s.lists = s.lists.filter(function (l) { return l.id !== id; });
      s.purchases = s.purchases.filter(function (b) { return b.listId !== id; });
    });
  }

  /* Zaključi listu: označene stavke postaju stvarne kupovine (uče potrošnju). */
  function completeList(listId, dateOverride) {
    return update(function (s) {
      var l = list(listId);
      if (!l || l.status === 'done') return null;
      var date = dateOverride || U.today();
      var pers = persons();
      var total = 0;
      l.items.forEach(function (it) {
        if (!it.checked) return;
        var p = product(it.productId);
        if (!p) return;
        var price = it.unitPrice !== null && it.unitPrice !== undefined && it.unitPrice !== ''
          ? +it.unitPrice
          : Engine.priceStats(it.productId).avg || p.priceHint || 0;
        total += price * it.qty;
        s.purchases.push({
          id: U.uid('b'),
          productId: it.productId,
          listId: l.id,
          date: date,
          qty: U.round2(it.qty),
          unitPrice: U.round2(price),
          kind: l.kind,
          persons: U.round2(pers)
        });
        delete s.snoozed[it.productId];
      });
      l.status = 'done';
      l.date = date;
      l.total = U.round2(total);
      return l;
    });
  }

  /* ---------- kupovine ---------- */
  function purchases(productId) {
    var all = state.purchases;
    if (productId) all = all.filter(function (b) { return b.productId === productId; });
    return all.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  function addPurchase(rec) {
    return update(function (s) {
      var b = {
        id: U.uid('b'),
        productId: rec.productId,
        listId: rec.listId || null,
        date: rec.date || U.today(),
        qty: U.round2(+rec.qty || 0),
        unitPrice: U.round2(+rec.unitPrice || 0),
        kind: rec.kind || 'regular',
        persons: +rec.persons || persons()
      };
      s.purchases.push(b);
      return b;
    });
  }

  function snooze(productId, days) {
    update(function (s) { s.snoozed[productId] = U.addDays(U.today(), days || 7); });
  }

  /* ---------- uvoz / izvoz ---------- */
  function exportJSON() { return JSON.stringify(state, null, 2); }
  function importJSON(text) {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.products)) throw new Error('Neispravna datoteka.');
    state = parsed;
    save();
    load();
    emit();
  }
  function reset() {
    state = defaults();
    save();
    emit();
  }

  global.Store = {
    load: load, save: save, on: on, update: update, get state() { return state; },
    persons: persons,
    products: products, product: product, addProduct: addProduct, updateProduct: updateProduct,
    removeProduct: removeProduct, findProductByName: findProductByName,
    lists: lists, list: list, activeList: activeList, createList: createList,
    ensureActiveList: ensureActiveList, addToList: addToList, updateListItem: updateListItem,
    removeFromList: removeFromList, removeList: removeList, completeList: completeList,
    purchases: purchases, addPurchase: addPurchase, snooze: snooze,
    exportJSON: exportJSON, importJSON: importJSON, reset: reset
  };
})(window);
