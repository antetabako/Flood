/* Špajza — zasloni: Danas, Lista, Špajza (zalihe), Izvještaj, Postavke. */
(function (global) {
  'use strict';

  var A = UI.actions;
  var filters = { pantry: '', pantrySort: 'urgency', reportYm: U.ym(U.today()) };

  /* ============================================================ DANAS */

  UI.screen('home', {
    title: 'Špajza',
    sub: function () {
      var h = Store.state.household;
      return h.name + ' · ' + h.adults + ' odrasl' + (h.adults === 1 ? 'a osoba' : 'e') +
        (h.children ? ' + ' + h.children + ' dj.' : '');
    },
    render: function () {
      var s = Store.state;
      if (!s.products.length) return emptyStart();

      var sugg = Engine.suggestions();
      var due = sugg.filter(function (x) { return x.status !== 'plan'; });
      var plan = sugg.filter(function (x) { return x.status === 'plan'; });
      var active = Store.activeList();
      var next = Engine.nextTripDate();
      var forecast = Engine.forecastMonthly();
      var out = [];

      out.push('<div class="card">' +
        '<div class="row between">' +
          '<div><div class="small muted">Sljedeća kupovina (procjena)</div>' +
          '<div style="font-size:20px;font-weight:700;letter-spacing:-.4px">' +
            (next ? U.fmtDate(next) + ' <span class="muted small strong">' + U.relDays(U.daysBetween(U.today(), next)) + '</span>' : 'Kad ti odgovara') +
          '</div></div>' +
          '<button class="btn-primary btn-sm" data-act="open-list">Otvori listu</button>' +
        '</div>' +
        '<div class="stats" style="margin-top:12px">' +
          stat(U.money(forecast, UI.cur()), 'očekivano/mjesec') +
          stat(Engine.tripInterval() + ' d', 'ritam kupovine') +
          stat(String(due.length), 'treba nadopuniti') +
        '</div></div>');

      if (due.length) {
        out.push('<div class="section-title">Podsjetnici · ističe uskoro</div>');
        out.push('<div class="card">' + due.slice(0, 8).map(function (x) {
          return '<div class="item">' +
            '<div class="grow">' +
            '<div class="row between"><span class="name truncate">' + CAT.catIcon(x.product.cat) + ' ' +
            U.esc(x.product.name) + '</span><span class="tiny muted nowrap">' + U.money(x.estCost, UI.cur()) + '</span></div>' +
            '<div class="tiny muted truncate" style="margin-top:2px">' + UI.statusBadge(x) +
            ' · zaliha ' + U.qtyFmt(x.cons.stock, x.product.unit) +
            ' · troši ' + U.qtyFmt(U.round2(x.cons.perMonth), x.product.unit) + '/mj</div></div>' +
            '<button class="btn-sm nowrap" data-act="chip-add" data-id="' + x.product.id + '">+ ' +
            U.qtyFmt(x.qty, x.product.unit) + '</button>' +
            '</div>';
        }).join('') + '</div>');
      } else {
        out.push('<div class="card"><div class="row"><span style="font-size:22px">✅</span>' +
          '<div class="grow small">Sve je popunjeno. Prvi proizvod ističe ' +
          (sugg.length ? U.relDays(sugg[0].daysLeft) + ' (' + U.esc(sugg[0].product.name) + ')' : 'za dulje vrijeme') +
          '.</div></div></div>');
      }

      if (plan.length) {
        out.push('<div class="section-title">Dodaj jednim dodirom</div>');
        out.push('<div class="chips">' + plan.slice(0, 12).map(UI.chip).join('') + '</div>');
      }

      if (active && active.items.length) {
        var b = Engine.basket(active.items.filter(function (i) { return i.checked; }));
        out.push('<div class="section-title">Lista u izradi</div>');
        out.push('<div class="card"><div class="row between">' +
          '<div><div class="strong">' + U.esc(active.name) + '</div>' +
          '<div class="tiny muted">' + active.items.length + ' stavki · ' +
          (active.kind === 'extra' ? '<span class="badge extra">vanredna</span>' : '<span class="badge">redovita</span>') + '</div></div>' +
          '<div class="right"><div class="strong">' + U.money(b.avg, UI.cur()) + '</div>' +
          '<div class="tiny muted">najniža ' + U.money(b.min, UI.cur()) + '</div></div>' +
          '</div>' +
          '<button class="btn-block btn-primary" style="margin-top:10px" data-act="open-list">Nastavi listu</button></div>');
      }

      out.push('<div class="section-title">Što sustav zna</div>');
      out.push('<div class="card tight small muted">' +
        'Praćeno proizvoda: <b class="strong" style="color:var(--text)">' + Store.products().length + '</b> · ' +
        'zabilježenih kupovina: <b class="strong" style="color:var(--text)">' + Store.state.purchases.length + '</b> · ' +
        'kupovina obavljeno: <b class="strong" style="color:var(--text)">' +
        Store.state.lists.filter(function (l) { return l.status === 'done'; }).length + '</b>' +
        '<div style="margin-top:6px">Potrošnja se računa po ekvivalentu ukućana (' + U.round2(Store.persons()) +
        '), pa se prijedlozi mijenjaju kad se promijeni broj članova kućanstva.</div></div>');

      return out.join('');
    }
  });

  function stat(v, k) {
    return '<div class="stat"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>';
  }

  function emptyStart() {
    return '<div class="card"><div class="empty"><span class="big">🛒</span>' +
      '<div class="strong" style="color:var(--text);font-size:16px">Počnimo od prve liste</div>' +
      '<p class="small">Dodaj namirnice ručno — nakon nekoliko kupovina Špajza sama nauči tvoj ritam ' +
      'i predlagat će što ti treba, koliko i koliko će koštati.</p></div>' +
      '<button class="btn-block btn-primary" data-act="open-list">Napravi prvu listu</button>' +
      '<button class="btn-block" style="margin-top:8px" data-act="load-demo">Učitaj demo podatke (5 mjeseci)</button>' +
      '</div>' +
      '<div class="card"><h2>Kako radi</h2><ol class="small muted" style="margin:0;padding-left:18px;line-height:1.7">' +
      '<li>Napraviš listu i označiš je kao kupljenu.</li>' +
      '<li>Špajza pamti količine i razmake između kupovina.</li>' +
      '<li>Sljedeći put predlaže proizvode kao čipove i kartice za slajdanje.</li>' +
      '<li>Javlja kad nešto ističe i procjenjuje cijenu košarice.</li>' +
      '<li>Na kraju mjeseca dobiješ izvještaj potrošnje.</li>' +
      '</ol></div>';
  }

  /* ============================================================= LISTA */

  UI.screen('list', {
    title: 'Lista',
    /* Otvaranje zaslona uvijek nudi listu spremnu za dopunu. */
    enter: function () { if (!Store.activeList()) Store.createList(); },
    sub: function () {
      var l = Store.activeList();
      return l ? U.fmtDate(l.date) + (l.store ? ' · ' + l.store : '') : 'nema aktivne liste';
    },
    render: function () {
      var l = Store.activeList();
      var out = [];
      if (!l) {
        out.push('<div class="card"><div class="empty"><span class="big">🧾</span>' +
          '<div>Nema otvorene liste.</div></div>' +
          '<button class="btn-block btn-primary" data-act="new-list">Nova lista</button></div>');
        out.push(pastLists());
        return out.join('');
      }

      out.push('<div class="card">' +
        '<div class="row between" style="margin-bottom:10px">' +
        '<div class="grow"><input value="' + U.esc(l.name) + '" data-change="list-name" style="font-weight:650;border:0;background:transparent;padding:0"></div>' +
        '<button class="icon-btn" data-act="list-menu" title="Više">⋯</button></div>' +
        '<div class="grid2">' +
        '<label class="field"><span>Datum</span><input type="date" value="' + l.date + '" data-change="list-date"></label>' +
        '<label class="field"><span>Trgovina</span><input value="' + U.esc(l.store || '') + '" placeholder="npr. Lidl" data-change="list-store"></label>' +
        '</div>' +
        '<div class="row between">' +
        '<div class="seg" role="group" aria-label="Vrsta kupovine">' +
        '<button data-act="list-kind" data-kind="regular" aria-pressed="' + (l.kind === 'regular') + '">Redovita</button>' +
        '<button data-act="list-kind" data-kind="extra" aria-pressed="' + (l.kind === 'extra') + '">Vanredna</button>' +
        '</div>' +
        '<span class="tiny muted right">' + (l.kind === 'extra'
          ? 'ne mijenja naučene navike' : 'uči tvoju potrošnju') + '</span>' +
        '</div></div>');

      var sugg = Engine.suggestions();
      if (sugg.length) {
        out.push('<div class="section-title">Prijedlozi · povuci desno za dodavanje</div>');
        out.push('<div id="swipes">' + sugg.slice(0, 6).map(function (x) {
          return '<div class="swipe-wrap">' +
            '<div class="swipe-bg"><span class="add">→ dodaj</span><span>preskoči ←</span></div>' +
            '<div class="swipe-card" data-id="' + x.product.id + '" data-qty="' + x.qty + '">' +
            '<div class="row">' +
            '<div class="grow">' +
            '<div class="row between"><span class="name truncate">' + CAT.catIcon(x.product.cat) + ' ' +
            U.esc(x.product.name) + '</span><span class="tiny muted nowrap">' + U.money(x.estCost, UI.cur()) + '</span></div>' +
            '<div class="tiny muted truncate" style="margin-top:3px">' + UI.statusBadge(x) +
            ' · predlažem ' + U.qtyFmt(x.qty, x.product.unit) + '</div>' +
            '<div style="margin:7px 0 5px">' + UI.stockBar(x.cons) + '</div>' +
            '<div class="tiny muted truncate">zaliha ' + U.qtyFmt(x.cons.stock, x.product.unit) +
            ' od ' + U.qtyFmt(x.cons.capacity, x.product.unit) + ' · pouzdanost: ' + x.cons.confidence + '</div></div>' +
            '<div style="display:grid;gap:6px;flex:0 0 auto">' +
            '<button class="btn-sm btn-primary" data-act="chip-add" data-id="' + x.product.id + '">Dodaj</button>' +
            '<button class="btn-sm" data-act="snooze" data-id="' + x.product.id + '">Ne treba</button></div>' +
            '</div></div></div>';
        }).join('') + '</div>');
      }

      var onList = {};
      l.items.forEach(function (i) { onList[i.productId] = true; });
      var recent = Engine.recentlyBought(30).filter(function (r) { return !onList[r.product.id]; });
      if (recent.length) {
        out.push('<div class="section-title">Već kupovano</div>');
        out.push('<div class="chips">' + recent.slice(0, 18).map(function (r) {
          return '<button class="chip" data-act="chip-add" data-id="' + r.product.id + '">' +
            '<span class="dot" style="background:var(--muted)"></span>' + U.esc(r.product.name) +
            '<span class="plus">+</span></button>';
        }).join('') + '</div>');
      }

      out.push('<div class="card"><div class="row">' +
        '<input id="addname" class="grow" list="catalog" placeholder="Dodaj namirnicu…" data-act="noop">' +
        '<button class="btn-primary" data-act="add-named">Dodaj</button></div>' +
        '<div class="tiny muted" style="margin-top:6px">Novi naziv automatski postaje praćeni proizvod.</div>' +
        datalist() + '</div>');

      out.push(listItemsCard(l));
      out.push(pastLists());
      return out.join('');
    },
    mount: function (root) {
      U.els('.swipe-card', root).forEach(function (node) {
        var id = node.dataset.id;
        U.attachSwipe(node, {
          onRight: function () { addToActive(id, +node.dataset.qty); },
          onLeft: function () { Store.snooze(id, 7); UI.toast('Preskočeno na 7 dana'); }
        });
      });
    }
  });

  function datalist() {
    var names = {};
    Store.products().forEach(function (p) { names[p.name] = 1; });
    CAT.CATALOG.forEach(function (c) { names[c.name] = 1; });
    return '<datalist id="catalog">' + Object.keys(names).sort().map(function (n) {
      return '<option value="' + U.esc(n) + '"></option>';
    }).join('') + '</datalist>';
  }

  function listItemsCard(l) {
    if (!l.items.length) {
      return '<div class="card"><div class="empty small">Lista je prazna — dodaj prijedloge gore ili upiši namirnicu.</div></div>';
    }
    var checked = l.items.filter(function (i) { return i.checked; });
    var b = Engine.basket(checked);
    var byCat = {};
    l.items.forEach(function (i) {
      var p = Store.product(i.productId);
      if (!p) return;
      (byCat[p.cat] = byCat[p.cat] || []).push(i);
    });

    var body = Object.keys(byCat).sort(function (a, c) {
      return CAT.catName(a).localeCompare(CAT.catName(c), 'hr');
    }).map(function (catId) {
      return '<div class="tiny muted" style="margin:10px 0 2px">' + CAT.catIcon(catId) + ' ' + CAT.catName(catId) + '</div>' +
        byCat[catId].map(function (i) {
          var p = Store.product(i.productId);
          var c = Engine.consumption(p.id);
          var ps = Engine.priceStats(p.id);
          var unit = i.unitPrice !== null && i.unitPrice !== undefined && i.unitPrice !== '' ? +i.unitPrice : ps.avg;
          var over = c && c.capacity && (c.stock + i.qty) > c.capacity * 1.02;
          return '<div class="item' + (i.checked ? '' : ' off') + '">' +
            '<button class="check" data-act="toggle-item" data-id="' + p.id + '" aria-pressed="' + !!i.checked + '">✓</button>' +
            '<div class="grow"><div class="name truncate">' + U.esc(p.name) + '</div>' +
            '<div class="tiny muted">' + U.money(unit || 0, UI.cur()) + '/' + p.unit +
            (ps.n ? ' · najniža ' + U.money(ps.min, UI.cur()) : ' <span class="badge">procjena</span>') +
            (over ? ' · <span style="color:var(--warn)">⚠ premašuje kapacitet špajze</span>' : '') +
            '</div></div>' +
            '<div class="stepper">' +
            '<button data-act="qty" data-id="' + p.id + '" data-dir="-1">−</button>' +
            '<span class="qty">' + U.qtyFmt(i.qty, p.unit) + '</span>' +
            '<button data-act="qty" data-id="' + p.id + '" data-dir="1">+</button>' +
            '</div>' +
            '<input class="price-input" inputmode="decimal" value="' + (unit ? U.round2(unit) : '') +
            '" data-change="item-price" data-id="' + p.id + '" aria-label="cijena po jedinici">' +
            '<button class="icon-btn btn-ghost" data-act="del-item" data-id="' + p.id + '" title="Ukloni">✕</button>' +
            '</div>';
        }).join('');
    }).join('');

    return '<div class="card"><h2>Košarica <span class="n">· ' + checked.length + '/' + l.items.length + '</span></h2>' +
      body +
      '<div class="totals" style="margin-top:14px">' +
      '<div class="total-box"><div class="k">Procjena (prosječne cijene)</div><div class="v">' + U.money(b.avg, UI.cur()) + '</div></div>' +
      '<div class="total-box best"><div class="k">Najniža košarica (primjer)</div><div class="v">' + U.money(b.min, UI.cur()) + '</div></div>' +
      '</div>' +
      '<div class="tiny muted">Raspon zabilježenih cijena: ' + U.money(b.min, UI.cur()) + ' – ' + U.money(b.max, UI.cur()) +
      (b.savings > 0.5 ? ' · uz najniže cijene uštedio bi <b>' + U.money(b.savings, UI.cur()) + '</b>' : '') +
      (b.unknown ? ' · ' + b.unknown + ' stavki bez poznate cijene' : '') + '</div>' +
      '<button class="btn-block btn-primary" style="margin-top:12px" data-act="complete-list">Označi kao kupljeno</button>' +
      '</div>';
  }

  function pastLists() {
    var done = Store.lists().filter(function (l) { return l.status === 'done'; });
    if (!done.length) return '';
    return '<div class="section-title">Prijašnje kupovine</div><div class="card">' +
      done.slice(0, 12).map(function (l) {
        return '<div class="item">' +
          '<div class="grow"><div class="name truncate">' + U.esc(l.name) +
          (l.kind === 'extra' ? ' <span class="badge extra">vanredna</span>' : '') + '</div>' +
          '<div class="tiny muted">' + U.fmtDate(l.date) + ' · ' + l.items.length + ' stavki' +
          (l.store ? ' · ' + U.esc(l.store) : '') + '</div></div>' +
          '<div class="right nowrap"><div class="strong">' + U.money(l.total, UI.cur()) + '</div></div>' +
          '<button class="btn-sm" data-act="repeat-list" data-id="' + l.id + '">Ponovi</button>' +
          '</div>';
      }).join('') + '</div>';
  }

  function addToActive(productId, qty) {
    var l = Store.ensureActiveList();
    var p = Store.product(productId);
    Store.addToList(l.id, productId, qty);
    UI.toast(p.name + ' dodano · ' + U.qtyFmt(qty || p.pack, p.unit));
  }

  /* =========================================================== ŠPAJZA */

  UI.screen('pantry', {
    title: 'Špajza',
    sub: function () { return Store.products().length + ' praćenih proizvoda'; },
    render: function () {
      var items = Store.products().map(function (p) {
        var c = Engine.consumption(p.id);
        var ps = Engine.priceStats(p.id);
        return { p: p, c: c, ps: ps };
      });

      if (filters.pantrySort === 'name') {
        items.sort(function (a, b) { return a.p.name.localeCompare(b.p.name, 'hr'); });
      } else if (filters.pantrySort === 'cat') {
        items.sort(function (a, b) {
          return CAT.catName(a.p.cat).localeCompare(CAT.catName(b.p.cat), 'hr') ||
            a.p.name.localeCompare(b.p.name, 'hr');
        });
      } else if (filters.pantrySort === 'spend') {
        items.sort(function (a, b) { return (b.c.perMonth * (b.ps.avg || 0)) - (a.c.perMonth * (a.ps.avg || 0)); });
      } else {
        items.sort(function (a, b) {
          var x = a.c.daysLeft === null ? 999 : a.c.daysLeft, y = b.c.daysLeft === null ? 999 : b.c.daysLeft;
          return x - y;
        });
      }

      var head = '<div class="card tight">' +
        '<div class="row"><input class="grow" id="pantry-q" placeholder="Traži proizvod…" value="' + U.esc(filters.pantry) + '" data-input="pantry-q">' +
        '<button class="btn-primary btn-sm" data-act="new-product">+ Novi</button></div>' +
        '<div class="row wrap" style="margin-top:9px">' +
        '<div class="seg">' +
        seg('urgency', 'Hitnost') + seg('name', 'Naziv') + seg('cat', 'Kategorija') + seg('spend', 'Trošak') +
        '</div></div></div>';

      if (!items.length) {
        return head + '<div class="card"><div class="empty small">Još nema proizvoda. Dodaj ih kroz listu ili gumbom “Novi”.</div></div>';
      }

      var rows = items.map(function (x) {
        var p = x.p, c = x.c, ps = x.ps;
        var badge = c.n === 0 ? '<span class="badge">nema povijesti</span>'
          : c.daysLeft <= 0 ? '<span class="badge out">potrošeno</span>'
            : c.daysLeft <= Store.state.household.reminderLeadDays ? '<span class="badge soon">' + U.relDays(c.daysLeft) + '</span>'
              : '<span class="badge ok">' + U.relDays(c.daysLeft) + '</span>';
        return '<div class="item" data-name="' + U.esc(p.name.toLowerCase()) + '" data-act="open-product" data-id="' + p.id + '" style="cursor:pointer">' +
          '<div style="font-size:19px;width:26px;text-align:center">' + CAT.catIcon(p.cat) + '</div>' +
          '<div class="grow">' +
          '<div class="row between"><span class="name truncate">' + U.esc(p.name) + '</span>' + badge + '</div>' +
          '<div style="margin:6px 0 4px">' + UI.stockBar(c) + '</div>' +
          '<div class="tiny muted truncate">zaliha ' + U.qtyFmt(c.stock, p.unit) + ' od ' + U.qtyFmt(c.capacity, p.unit) +
          ' · troši ' + U.qtyFmt(U.round2(c.perMonth), p.unit) + '/mj · ' + U.money(ps.avg, UI.cur()) + '/' + p.unit +
          ' · ' + c.n + ' kupovina · ' + c.confidence +
          '</div></div></div>';
      }).join('');

      return head + '<div class="card" id="pantry-list">' + rows + '</div>';
    },
    mount: function (root) {
      var q = filters.pantry.toLowerCase();
      if (q) applyPantryFilter(q);
      var input = U.el('#pantry-q', root);
      if (input && document.activeElement !== input && filters.pantryFocus) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
  });

  function seg(id, label) {
    return '<button data-act="pantry-sort" data-sort="' + id + '" aria-pressed="' +
      (filters.pantrySort === id) + '">' + label + '</button>';
  }

  function applyPantryFilter(q) {
    U.els('#pantry-list .item').forEach(function (row) {
      row.classList.toggle('hidden', q && row.dataset.name.indexOf(q) < 0);
    });
  }

  function productSheet(id) {
    var p = Store.product(id);
    if (!p) return;
    var c = Engine.consumption(id);
    var ps = Engine.priceStats(id);
    var hist = Store.purchases(id).slice().reverse().slice(0, 12);

    var body =
      '<div class="stats" style="margin-bottom:12px">' +
      stat(U.qtyFmt(c.stock, p.unit), 'zaliha') +
      stat(c.daysLeft === null ? '—' : Math.max(0, Math.round(c.daysLeft)) + ' d', 'dostaje još') +
      stat(U.money(ps.avg, UI.cur()), 'prosj. cijena') +
      '</div>' +
      '<div class="hint" style="margin-bottom:12px">Potrošnja: <b>' + U.qtyFmt(U.round2(c.perMonth), p.unit) + '/mjesec</b> ' +
      '(' + U.qtyFmt(U.round2(c.rate * 7), p.unit) + '/tjedan) · jedno pakiranje traje ~' + Math.round(c.packCycle) + ' dana · ' +
      'pouzdanost procjene: <b>' + c.confidence + '</b> (' + c.intervals + ' razmaka)</div>' +
      '<div class="grid2">' +
      '<label class="field"><span>Naziv</span><input id="f-name" value="' + U.esc(p.name) + '"></label>' +
      '<label class="field"><span>Kategorija</span><select id="f-cat">' +
      CAT.CATEGORIES.map(function (k) {
        return '<option value="' + k.id + '"' + (k.id === p.cat ? ' selected' : '') + '>' + k.icon + ' ' + k.name + '</option>';
      }).join('') + '</select></label>' +
      '</div><div class="grid3">' +
      '<label class="field"><span>Jedinica</span><select id="f-unit">' +
      ['kom', 'pak', 'kg', 'g', 'l', 'ml'].map(function (u) {
        return '<option' + (u === p.unit ? ' selected' : '') + '>' + u + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>Pakiranje</span><input id="f-pack" inputmode="decimal" value="' + p.pack + '"></label>' +
      '<label class="field"><span>Kapacitet</span><input id="f-cap" inputmode="decimal" value="' + (p.capacity || '') +
      '" placeholder="' + U.round2(c.capacity) + '"></label>' +
      '</div>' +
      '<label class="row" style="gap:8px;margin:2px 0 12px"><input type="checkbox" id="f-ess" style="width:auto"' +
      (p.essential ? ' checked' : '') + '><span class="small">Osnovna namirnica — uvijek predloži</span></label>' +
      '<div class="section-title" style="margin-top:4px">Povijest kupovina</div>' +
      (hist.length ? '<div>' + hist.map(function (b) {
        return '<div class="item"><div class="grow small">' + U.fmtDate(b.date) +
          (b.kind === 'extra' ? ' <span class="badge extra">vanredna</span>' : '') + '</div>' +
          '<div class="small nowrap">' + U.qtyFmt(b.qty, p.unit) + '</div>' +
          '<div class="small nowrap right" style="width:78px">' + U.money(b.unitPrice * b.qty, UI.cur()) + '</div></div>';
      }).join('') + '</div>' : '<div class="small muted">Još nema zabilježenih kupovina.</div>') +
      '<div class="row" style="margin-top:12px;gap:8px">' +
      '<button class="btn-sm" data-act="add-purchase" data-id="' + p.id + '">+ Ručno upiši kupovinu</button>' +
      '<button class="btn-sm btn-danger" data-act="del-product" data-id="' + p.id + '">Obriši proizvod</button>' +
      '</div>';

    UI.sheet({
      title: CAT.catIcon(p.cat) + ' ' + p.name,
      body: body,
      okText: 'Spremi',
      cancelText: 'Zatvori',
      focus: false,
      onOk: function (sh) {
        Store.updateProduct(p.id, {
          name: U.el('#f-name', sh).value.trim() || p.name,
          cat: U.el('#f-cat', sh).value,
          unit: U.el('#f-unit', sh).value,
          pack: +String(U.el('#f-pack', sh).value).replace(',', '.') || p.pack,
          capacity: +String(U.el('#f-cap', sh).value).replace(',', '.') || 0,
          essential: U.el('#f-ess', sh).checked
        });
        UI.toast('Spremljeno');
      }
    });
  }

  /* ======================================================== IZVJEŠTAJ */

  UI.screen('report', {
    title: 'Izvještaj',
    sub: function () { return U.ymLabel(filters.reportYm + '-01'); },
    render: function () {
      var months = {};
      Store.purchases().forEach(function (b) { months[U.ym(b.date)] = 1; });
      months[U.ym(U.today())] = 1;
      var keys = Object.keys(months).sort().reverse();
      if (keys.indexOf(filters.reportYm) < 0) filters.reportYm = keys[0];

      var r = Engine.report(filters.reportYm);
      var prevKey = prevMonth(filters.reportYm);
      var prev = Engine.report(prevKey);
      var delta = prev.total ? Math.round(((r.total - prev.total) / prev.total) * 100) : null;
      var ser = Engine.series(12);
      var maxCat = r.categories.length ? r.categories[0].spent : 1;

      var out = [];
      out.push('<div class="card tight"><label class="row"><span class="small muted nowrap">Mjesec</span>' +
        '<select class="grow" data-change="report-month">' + keys.map(function (k) {
          return '<option value="' + k + '"' + (k === filters.reportYm ? ' selected' : '') + '>' + U.ymLabel(k + '-01') + '</option>';
        }).join('') + '</select></label></div>');

      out.push('<div class="card"><div class="row between" style="margin-bottom:10px">' +
        '<div><div class="small muted">Ukupno potrošeno</div>' +
        '<div style="font-size:28px;font-weight:750;letter-spacing:-.8px">' + U.money(r.total, UI.cur()) + '</div></div>' +
        (delta === null ? '' : '<div class="right"><div class="badge ' + (delta > 0 ? 'out' : 'ok') + '">' +
          (delta > 0 ? '▲ ' : '▼ ') + Math.abs(delta) + ' %</div>' +
          '<div class="tiny muted" style="margin-top:4px">vs ' + U.ymLabel(prevKey + '-01') + '</div></div>') +
        '</div>' +
        '<div class="stats">' +
        stat(U.money(r.perPerson, UI.cur()), 'po osobi') +
        stat(U.money(r.avgTrip, UI.cur()), 'po kupovini') +
        stat(String(r.trips), 'kupovina') +
        '</div>' +
        '<div class="totals" style="margin-top:10px">' +
        '<div class="total-box"><div class="k">Redovito</div><div class="v">' + U.money(r.regular, UI.cur()) + '</div></div>' +
        '<div class="total-box"><div class="k">Vanredno</div><div class="v">' + U.money(r.extra, UI.cur()) + '</div></div>' +
        '</div>' +
        (r.savings > 1 ? '<div class="hint">Da si sve kupio po najnižoj zabilježenoj cijeni, mjesec bi stajao ' +
          '<b>' + U.money(r.minTotal, UI.cur()) + '</b> — razlika je <b>' + U.money(r.savings, UI.cur()) + '</b>.</div>' : '') +
        '</div>');

      out.push('<div class="card"><h2>Kretanje kroz 12 mjeseci</h2>' + UI.barChart(ser) +
        '<div class="tiny muted row" style="gap:14px;margin-top:6px">' +
        '<span><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:var(--brand)"></span> redovito</span>' +
        '<span><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:var(--accent)"></span> vanredno</span>' +
        '<span class="grow right">očekivano/mj: ' + U.money(Engine.forecastMonthly(), UI.cur()) + '</span>' +
        '</div></div>');

      if (r.categories.length) {
        out.push('<div class="card"><h2>Po kategorijama</h2>' + r.categories.map(function (c) {
          return '<div class="catbar"><div class="truncate small">' + c.icon + ' ' + c.name + '</div>' +
            '<div class="track"><i style="width:' + Math.round((c.spent / maxCat) * 100) + '%"></i></div>' +
            '<div class="amt">' + U.money(c.spent, UI.cur()) + '</div></div>';
        }).join('') + '</div>');
      }

      if (r.top.length) {
        out.push('<div class="card"><h2>Najveće stavke</h2>' + r.top.slice(0, 12).map(function (t) {
          return '<div class="item"><div class="grow truncate">' + CAT.catIcon(t.product.cat) + ' ' + U.esc(t.product.name) +
            '<div class="tiny muted">' + U.qtyFmt(U.round2(t.qty), t.product.unit) + ' · ' + t.times + '× kupljeno</div></div>' +
            '<div class="right strong nowrap">' + U.money(t.spent, UI.cur()) + '</div></div>';
        }).join('') + '</div>');
      }

      if (!r.items) {
        out.push('<div class="card"><div class="empty small">Za ovaj mjesec nema zabilježenih kupovina.</div></div>');
      }
      return out.join('');
    }
  });

  function prevMonth(k) {
    var p = k.split('-');
    var d = new Date(+p[0], +p[1] - 2, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  /* ========================================================= POSTAVKE */

  UI.screen('settings', {
    title: 'Postavke',
    sub: function () { return 'kućanstvo, podsjetnici, podaci'; },
    render: function () {
      var h = Store.state.household;
      var notifState = !('Notification' in window) ? 'nije podržano u ovom pregledniku'
        : Notification.permission === 'granted' ? (h.notifications ? 'uključeno' : 'dopušteno, isključeno')
          : Notification.permission === 'denied' ? 'blokirano u pregledniku' : 'nije uključeno';

      return '<div class="card"><h2>Kućanstvo</h2>' +
        '<label class="field"><span>Naziv</span><input value="' + U.esc(h.name) + '" data-change="hh-name"></label>' +
        '<div class="grid2">' +
        '<label class="field"><span>Odraslih</span><input type="number" min="1" max="12" value="' + h.adults + '" data-change="hh-adults"></label>' +
        '<label class="field"><span>Djece</span><input type="number" min="0" max="12" value="' + h.children + '" data-change="hh-children"></label>' +
        '</div>' +
        '<div class="tiny muted">Potrošnja se skalira po ekvivalentu ukućana (dijete = 0,7 odrasle osobe). ' +
        'Trenutno: <b>' + U.round2(Store.persons()) + '</b>. Promjena broja članova odmah mijenja predložene količine.</div>' +
        '</div>' +

        '<div class="card"><h2>Prijedlozi i podsjetnici</h2>' +
        '<div class="grid2">' +
        '<label class="field"><span>Javi mi X dana ranije</span><input type="number" min="0" max="14" value="' + h.reminderLeadDays + '" data-change="hh-lead"></label>' +
        '<label class="field"><span>Zaliha pokriva (dana)</span><input type="number" min="0" max="60" value="' + (h.coverDays || '') +
        '" placeholder="auto: ' + Engine.coverDays() + '" data-change="hh-cover"></label>' +
        '</div>' +
        '<div class="tiny muted" style="margin-bottom:10px">Ritam kupovine naučen iz povijesti: svakih <b>' + Engine.tripInterval() + '</b> dana.</div>' +
        '<div class="row between"><div class="small">Obavijesti u pregledniku<div class="tiny muted">' + notifState + '</div></div>' +
        '<button class="btn-sm" data-act="toggle-notif">' + (h.notifications ? 'Isključi' : 'Uključi') + '</button></div>' +
        '</div>' +

        '<div class="card"><h2>Prikaz</h2>' +
        '<label class="field"><span>Valuta</span><input value="' + U.esc(h.currency) + '" data-change="hh-currency" style="max-width:120px"></label>' +
        '</div>' +

        '<div class="card"><h2>Podaci</h2>' +
        '<div class="small muted" style="margin-bottom:10px">Sve ostaje na ovom uređaju (localStorage). Izvezi ako želiš prenijeti na drugi uređaj.</div>' +
        '<div class="row wrap" style="gap:8px">' +
        '<button class="btn-sm" data-act="export">Izvezi JSON</button>' +
        '<button class="btn-sm" data-act="import">Uvezi JSON</button>' +
        '<button class="btn-sm" data-act="load-demo">Demo podaci</button>' +
        '<button class="btn-sm btn-danger" data-act="reset">Obriši sve</button>' +
        '</div><input type="file" id="importfile" accept="application/json" class="hidden"></div>' +

        '<div class="card tight tiny muted">Špajza · offline aplikacija za praćenje potrošnje namirnica. ' +
        'Podaci se ne šalju nikamo.</div>';
    }
  });

  /* ============================================================ AKCIJE */

  A['noop'] = function () {};

  A['open-list'] = function () { UI.go('list'); };
  A['new-list'] = function () { Store.createList(); UI.toast('Nova lista'); };

  A['chip-add'] = function (t) {
    var p = Store.product(t.dataset.id);
    if (!p) return;
    var c = Engine.consumption(p.id);
    addToActive(p.id, Engine.suggestedQty(c));
  };

  A['snooze'] = function (t) {
    Store.snooze(t.dataset.id, 7);
    UI.toast('Preskočeno na 7 dana');
  };

  A['list-kind'] = function (t) {
    var l = Store.activeList();
    if (l) Store.update(function () { l.kind = t.dataset.kind; });
  };

  A['add-named'] = function () {
    var input = U.el('#addname');
    var name = (input.value || '').trim();
    if (!name) { input.focus(); return; }
    var p = Store.findProductByName(name) || Store.addProduct({ name: name });
    input.value = '';
    addToActive(p.id, Engine.suggestedQty(Engine.consumption(p.id)));
  };

  A['toggle-item'] = function (t) {
    var l = Store.activeList();
    var it = l.items.filter(function (i) { return i.productId === t.dataset.id; })[0];
    Store.updateListItem(l.id, t.dataset.id, { checked: !it.checked });
  };

  A['qty'] = function (t) {
    var l = Store.activeList();
    var p = Store.product(t.dataset.id);
    var it = l.items.filter(function (i) { return i.productId === p.id; })[0];
    var step = p.pack || 1;
    var q = U.round2(it.qty + (+t.dataset.dir) * step);
    if (q <= 0) { Store.removeFromList(l.id, p.id); return; }
    Store.updateListItem(l.id, p.id, { qty: q });
  };

  A['del-item'] = function (t) {
    var l = Store.activeList();
    Store.removeFromList(l.id, t.dataset.id);
  };

  A['item-price'] = function (t) {
    var l = Store.activeList();
    var v = String(t.value).replace(',', '.').trim();
    Store.updateListItem(l.id, t.dataset.id, { unitPrice: v === '' ? null : U.round2(+v) });
  };

  A['list-name'] = function (t) {
    var l = Store.activeList();
    Store.update(function () { l.name = t.value; });
  };
  A['list-date'] = function (t) {
    var l = Store.activeList();
    Store.update(function () { l.date = t.value || U.today(); });
  };
  A['list-store'] = function (t) {
    var l = Store.activeList();
    Store.update(function () { l.store = t.value; });
  };

  A['list-menu'] = function () {
    var l = Store.activeList();
    UI.sheet({
      title: 'Lista',
      actions: false,
      body: '<button class="btn-block" data-act="clear-list">Isprazni listu</button>' +
        '<button class="btn-block btn-danger" style="margin-top:8px" data-act="drop-list" data-id="' + l.id + '">Obriši listu</button>' +
        '<button class="btn-block btn-ghost" style="margin-top:8px" data-act="sheet-close">Zatvori</button>'
    });
  };
  A['clear-list'] = function () {
    var l = Store.activeList();
    Store.update(function () { l.items = []; });
    UI.close();
  };
  A['drop-list'] = function (t) {
    Store.removeList(t.dataset.id);
    UI.close();
  };

  A['complete-list'] = function () {
    var l = Store.activeList();
    var b = Engine.basket(l.items.filter(function (i) { return i.checked; }));
    UI.confirm('Kupovina obavljena?',
      'Označene stavke bilježe se kao kupljene ' + U.fmtDate(l.date) + ' i ulaze u učenje potrošnje. Procjena: ' +
      U.money(b.avg, UI.cur()) + '.',
      'Da, kupljeno',
      function () {
        var done = Store.completeList(l.id, l.date);
        UI.toast('Zabilježeno: ' + U.money(done ? done.total : 0, UI.cur()));
      });
  };

  A['repeat-list'] = function (t) {
    var src = Store.list(t.dataset.id);
    if (!src) return;
    var nl = Store.createList({ name: 'Ponovljeno: ' + src.name, kind: 'regular', store: src.store });
    src.items.forEach(function (i) {
      var c = Engine.consumption(i.productId);
      Store.addToList(nl.id, i.productId, c ? Engine.suggestedQty(c) : i.qty);
    });
    UI.toast('Lista kopirana s osvježenim količinama');
    UI.go('list');
  };

  A['pantry-sort'] = function (t) {
    filters.pantrySort = t.dataset.sort;
    UI.render();
  };
  A['pantry-q'] = function (t) {
    filters.pantry = t.value;
    filters.pantryFocus = true;
    applyPantryFilter(t.value.toLowerCase());
  };

  A['open-product'] = function (t) { productSheet(t.dataset.id); };

  A['new-product'] = function () {
    UI.sheet({
      title: 'Novi proizvod',
      body: '<label class="field"><span>Naziv</span><input id="np-name" list="catalog" placeholder="npr. Mlijeko 1 l"></label>' +
        '<div class="grid2">' +
        '<label class="field"><span>Kategorija</span><select id="np-cat">' +
        CAT.CATEGORIES.map(function (k) { return '<option value="' + k.id + '">' + k.icon + ' ' + k.name + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="field"><span>Jedinica</span><select id="np-unit">' +
        ['kom', 'pak', 'kg', 'g', 'l', 'ml'].map(function (u) { return '<option>' + u + '</option>'; }).join('') +
        '</select></label></div>' +
        '<div class="grid2">' +
        '<label class="field"><span>Pakiranje</span><input id="np-pack" inputmode="decimal" value="1"></label>' +
        '<label class="field"><span>Cijena po jedinici</span><input id="np-price" inputmode="decimal" placeholder="npr. 1,29"></label>' +
        '</div>' + datalist(),
      okText: 'Dodaj',
      onOk: function (sh) {
        var name = U.el('#np-name', sh).value.trim();
        if (!name) return true;
        Store.addProduct({
          name: name,
          cat: U.el('#np-cat', sh).value,
          unit: U.el('#np-unit', sh).value,
          pack: +String(U.el('#np-pack', sh).value).replace(',', '.') || 1,
          priceHint: +String(U.el('#np-price', sh).value).replace(',', '.') || 0
        });
        UI.toast('Proizvod dodan');
      }
    });
  };

  A['del-product'] = function (t) {
    var p = Store.product(t.dataset.id);
    UI.confirm('Obrisati “' + p.name + '”?', 'Briše se i sva povijest kupovina tog proizvoda.', 'Obriši', function () {
      Store.removeProduct(p.id);
      UI.toast('Obrisano');
    });
  };

  A['add-purchase'] = function (t) {
    var p = Store.product(t.dataset.id);
    var ps = Engine.priceStats(p.id);
    UI.sheet({
      title: 'Kupovina · ' + p.name,
      body: '<div class="grid2">' +
        '<label class="field"><span>Datum</span><input type="date" id="ap-date" value="' + U.today() + '"></label>' +
        '<label class="field"><span>Količina (' + p.unit + ')</span><input id="ap-qty" inputmode="decimal" value="' + p.pack + '"></label>' +
        '</div><div class="grid2">' +
        '<label class="field"><span>Cijena / ' + p.unit + '</span><input id="ap-price" inputmode="decimal" value="' + (ps.avg || '') + '"></label>' +
        '<label class="field"><span>Vrsta</span><select id="ap-kind"><option value="regular">Redovita</option><option value="extra">Vanredna</option></select></label>' +
        '</div>',
      okText: 'Spremi',
      onOk: function (sh) {
        Store.addPurchase({
          productId: p.id,
          date: U.el('#ap-date', sh).value || U.today(),
          qty: +String(U.el('#ap-qty', sh).value).replace(',', '.') || p.pack,
          unitPrice: +String(U.el('#ap-price', sh).value).replace(',', '.') || 0,
          kind: U.el('#ap-kind', sh).value
        });
        UI.toast('Kupovina zabilježena');
      }
    });
  };

  A['report-month'] = function (t) {
    filters.reportYm = t.value;
    UI.render();
  };

  /* postavke */
  function hh(patch) { Store.update(function (s) { Object.assign(s.household, patch); }); }
  A['hh-name'] = function (t) { hh({ name: t.value }); };
  A['hh-adults'] = function (t) { hh({ adults: U.clamp(+t.value || 1, 1, 12) }); };
  A['hh-children'] = function (t) { hh({ children: U.clamp(+t.value || 0, 0, 12) }); };
  A['hh-lead'] = function (t) { hh({ reminderLeadDays: U.clamp(+t.value || 0, 0, 14) }); };
  A['hh-cover'] = function (t) { hh({ coverDays: U.clamp(+t.value || 0, 0, 60) }); };
  A['hh-currency'] = function (t) { hh({ currency: t.value || '€' }); };

  A['toggle-notif'] = function () {
    var h = Store.state.household;
    if (h.notifications) { hh({ notifications: false }); return; }
    if (!('Notification' in window)) { UI.toast('Preglednik ne podržava obavijesti'); return; }
    try {
      Notification.requestPermission().then(function (perm) {
        if (perm === 'granted') { hh({ notifications: true }); UI.maybeNotify(); UI.toast('Obavijesti uključene'); }
        else { UI.toast('Dopuštenje nije dano'); UI.render(); }
      }).catch(function () { UI.toast('Obavijesti nisu dostupne ovdje'); });
    } catch (e) {
      UI.toast('Obavijesti nisu dostupne ovdje');
    }
  };

  /* Ugrađeni prikaz (npr. u okviru) ne smije preuzimati datoteke — tamo nudimo tekst. */
  function embedded() {
    try { return window.self !== window.top; } catch (e) { return true; }
  }

  function copyFrom(ta) {
    ta.focus();
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* ide dalje */ }
    if (ok) { UI.toast('Kopirano'); return; }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ta.value).then(
        function () { UI.toast('Kopirano'); },
        function () { UI.toast('Označi tekst i kopiraj ručno'); }
      );
      return;
    }
    UI.toast('Označi tekst i kopiraj ručno');
  }

  A['export'] = function () {
    var json = Store.exportJSON();
    if (!embedded()) {
      var blob = new Blob([json], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'spajza-' + U.today() + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      UI.toast('Datoteka preuzeta');
      return;
    }
    UI.sheet({
      title: 'Izvoz podataka',
      body: '<div class="small muted" style="margin-bottom:8px">Kopiraj tekst i spremi ga gdje želiš. ' +
        'Uvozom istog teksta vraćaš sve proizvode, kupovine i postavke.</div>' +
        '<textarea id="ex-json" readonly rows="8" style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">' +
        U.esc(json) + '</textarea>',
      okText: 'Kopiraj',
      focus: false,
      onOk: function (sh) { copyFrom(U.el('#ex-json', sh)); return true; }
    });
  };

  A['import'] = function () {
    UI.sheet({
      title: 'Uvoz podataka',
      body: '<button class="btn-block" data-act="import-file">Odaberi datoteku…</button>' +
        '<div class="section-title">ili zalijepi izvezeni JSON</div>' +
        '<textarea id="imp-json" rows="7" placeholder="{ …" style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace"></textarea>',
      okText: 'Uvezi',
      focus: false,
      onOk: function (sh) {
        var v = U.el('#imp-json', sh).value.trim();
        if (!v) { UI.toast('Zalijepi podatke ili odaberi datoteku'); return true; }
        try { Store.importJSON(v); UI.toast('Podaci uvezeni'); }
        catch (e) { UI.toast('Neispravan JSON'); return true; }
      }
    });
  };

  A['import-file'] = function () {
    var f = U.el('#importfile');
    f.onchange = function () {
      var file = f.files[0];
      if (!file) return;
      var r = new FileReader();
      r.onload = function () {
        try { Store.importJSON(r.result); UI.close(); UI.toast('Podaci uvezeni'); }
        catch (e) { UI.toast('Neispravna datoteka'); }
      };
      r.readAsText(file);
    };
    f.click();
  };

  A['load-demo'] = function () {
    UI.confirm('Učitati demo podatke?', 'Postojeći proizvodi, liste i kupovine bit će zamijenjeni s 5 mjeseci primjera.',
      'Učitaj', function () { Demo.generate(5); UI.toast('Demo podaci učitani'); UI.go('home'); });
  };

  A['reset'] = function () {
    UI.confirm('Obrisati sve podatke?', 'Ovo se ne može poništiti.', 'Obriši sve', function () {
      Store.reset();
      UI.toast('Obrisano');
      UI.go('home');
    });
  };
})(window);
