/* Špajza — okvir sučelja: prikaz zaslona, dijalozi, obavijesti i mali widgeti. */
(function (global) {
  'use strict';

  var screens = {};
  var actions = {};
  var current = 'home';
  var root, navEl, titleEl, subEl;

  /* ---------- osnovno ---------- */
  function screen(name, def) { screens[name] = def; }
  function go(name) {
    if (!screens[name]) return;
    if (screens[name].enter) screens[name].enter();
    current = name;
    try { localStorage.setItem('spajza.view', name); } catch (e) {}
    render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'auto' : 'auto' });
  }

  function render() {
    var def = screens[current];
    if (!def) return;
    root.innerHTML = def.render();
    titleEl.textContent = def.title || 'Špajza';
    subEl.textContent = typeof def.sub === 'function' ? def.sub() : (def.sub || '');
    if (def.mount) def.mount(root);
    renderNav();
  }

  var NAV = [
    { id: 'home', ic: '🏠', label: 'Danas' },
    { id: 'list', ic: '🧾', label: 'Lista' },
    { id: 'pantry', ic: '🥫', label: 'Špajza' },
    { id: 'report', ic: '📊', label: 'Izvještaj' },
    { id: 'settings', ic: '⚙️', label: 'Postavke' }
  ];

  function renderNav() {
    var due = Engine.suggestions().filter(function (s) { return s.status !== 'plan'; }).length;
    var active = Store.activeList();
    var items = active ? active.items.length : 0;
    navEl.innerHTML = '<div class="app">' + NAV.map(function (n) {
      var pill = n.id === 'home' && due ? '<span class="pill">' + due + '</span>'
        : n.id === 'list' && items ? '<span class="pill" style="background:var(--brand)">' + items + '</span>' : '';
      return '<button data-act="nav" data-view="' + n.id + '"' +
        (current === n.id ? ' aria-current="page"' : '') + '>' +
        '<span class="ic">' + n.ic + '</span>' + n.label + pill + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- dijalog ---------- */
  function sheet(opts) {
    close();
    var bd = document.createElement('div');
    bd.className = 'sheet-bd';
    bd.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' +
      '<h3>' + U.esc(opts.title || '') + '</h3>' +
      '<div class="sheet-body">' + (opts.body || '') + '</div>' +
      (opts.actions === false ? '' : '<div class="actions">' +
        '<button data-act="sheet-close" class="btn-ghost">' + U.esc(opts.cancelText || 'Zatvori') + '</button>' +
        (opts.okText ? '<button data-act="sheet-ok" class="btn-primary">' + U.esc(opts.okText) + '</button>' : '') +
        '</div>') +
      '</div>';
    bd.addEventListener('click', function (e) { if (e.target === bd) close(); });
    document.body.appendChild(bd);
    sheet._ok = opts.onOk || null;
    if (opts.onMount) opts.onMount(bd.querySelector('.sheet'));
    var first = bd.querySelector('input, select, textarea');
    if (first && opts.focus !== false) setTimeout(function () { first.focus(); }, 60);
    return bd;
  }
  function close() {
    var bd = document.querySelector('.sheet-bd');
    if (bd) bd.remove();
    sheet._ok = null;
  }
  function confirmSheet(title, text, okText, onOk) {
    sheet({
      title: title,
      body: '<p class="muted small" style="margin:0">' + U.esc(text) + '</p>',
      okText: okText || 'Potvrdi',
      cancelText: 'Odustani',
      onOk: onOk
    });
  }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.remove(); }, 2200);
  }

  /* ---------- widgeti ---------- */
  function cur() { return Store.state.household.currency || '€'; }

  function statusBadge(s) {
    if (s.status === 'out') return '<span class="badge out">potrošeno</span>';
    if (s.status === 'soon') return '<span class="badge soon">' + U.relDays(s.daysLeft) + '</span>';
    return '<span class="badge">' + U.relDays(s.daysLeft) + '</span>';
  }

  function stockBar(cons) {
    var pct = Math.round((cons.fill || 0) * 100);
    var cls = pct <= 8 ? 'bar is-empty' : pct <= 30 ? 'bar is-low' : 'bar';
    return '<div class="' + cls + '"><i style="width:' + U.clamp(pct, 2, 100) + '%"></i></div>';
  }

  function chip(s) {
    return '<button class="chip ' + s.status + '" data-act="chip-add" data-id="' + s.product.id + '">' +
      '<span class="dot"></span>' + U.esc(s.product.name) +
      '<span class="tiny muted">' + U.qtyFmt(s.qty, s.product.unit) + '</span>' +
      '<span class="plus">+</span></button>';
  }

  /* Jednostavan stupčasti graf (SVG, bez vanjskih biblioteka). */
  function barChart(data) {
    if (!data.length) return '';
    var W = 340, H = 140, pad = 18, bw = (W - pad * 2) / data.length;
    var max = Math.max.apply(null, data.map(function (d) { return d.total; })) || 1;
    var bars = data.map(function (d, i) {
      var x = pad + i * bw + bw * 0.16;
      var w = bw * 0.68;
      var hReg = (d.regular / max) * (H - 34);
      var hExt = (d.extra / max) * (H - 34);
      var yExt = H - 18 - hExt;
      var yReg = yExt - hReg;
      return '<rect class="bar-e" x="' + x.toFixed(1) + '" y="' + yExt.toFixed(1) + '" width="' + w.toFixed(1) +
        '" height="' + Math.max(0, hExt).toFixed(1) + '" rx="2"></rect>' +
        '<rect class="bar-r" x="' + x.toFixed(1) + '" y="' + yReg.toFixed(1) + '" width="' + w.toFixed(1) +
        '" height="' + Math.max(0, hReg).toFixed(1) + '" rx="2"></rect>' +
        '<text class="lbl" x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + d.label + '</text>' +
        (d.total > 0 ? '<text class="val" x="' + (x + w / 2).toFixed(1) + '" y="' + (yReg - 4).toFixed(1) +
          '" text-anchor="middle">' + Math.round(d.total) + '</text>' : '');
    }).join('');
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" ' +
      'aria-label="Mjesečni trošak">' + bars + '</svg>';
  }

  /* ---------- obavijesti (podsjetnici) ---------- */
  function maybeNotify() {
    var h = Store.state.household;
    if (!h.notifications || !('Notification' in window) || Notification.permission !== 'granted') return;
    var key = 'spajza.notified';
    try { if (localStorage.getItem(key) === U.today()) return; } catch (e) { return; }
    var due = Engine.suggestions().filter(function (s) { return s.status !== 'plan'; });
    if (!due.length) return;
    var names = due.slice(0, 4).map(function (s) { return s.product.name; }).join(', ');
    try {
      new Notification('Špajza — vrijeme za nadopunu', {
        body: due.length + ' ' + (due.length === 1 ? 'namirnica ističe' : 'namirnica ističe') + ': ' + names +
          (due.length > 4 ? ' …' : ''),
        tag: 'spajza-due'
      });
      localStorage.setItem(key, U.today());
    } catch (e) { /* ignoriramo */ }
  }

  /* ---------- pokretanje ---------- */
  function init() {
    root = U.el('#view');
    navEl = U.el('#nav');
    titleEl = U.el('#title');
    subEl = U.el('#subtitle');

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      if (!t) return;
      var act = t.dataset.act;
      if (act === 'nav') { go(t.dataset.view); return; }
      if (act === 'sheet-close') { close(); return; }
      if (act === 'sheet-ok') {
        var fn = sheet._ok;
        var bd = document.querySelector('.sheet-bd');
        if (fn) { var keep = fn(bd ? bd.querySelector('.sheet') : null); if (keep === true) return; }
        close();
        return;
      }
      if (actions[act]) { e.preventDefault(); actions[act](t, e); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });

    Store.on(function () { render(); });

    try { current = localStorage.getItem('spajza.view') || 'home'; } catch (e) {}
    if (!screens[current]) current = 'home';
    render();
    maybeNotify();
  }

  global.UI = {
    screen: screen, go: go, render: render, sheet: sheet, close: close,
    confirm: confirmSheet, toast: toast, actions: actions, init: init,
    chip: chip, stockBar: stockBar, statusBadge: statusBadge, barChart: barChart,
    cur: cur, maybeNotify: maybeNotify,
    get current() { return current; }
  };
})(window);
