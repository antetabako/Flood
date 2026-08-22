/* Špajza — pomoćne funkcije (datumi, brojevi, DOM) */
(function (global) {
  'use strict';

  var DAY = 86400000;

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  /* --- datumi: radimo s ISO stringom "YYYY-MM-DD" kao kanonskim oblikom --- */
  function toDate(v) {
    if (v instanceof Date) return v;
    var p = String(v).slice(0, 10).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function iso(d) {
    d = toDate(d);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function today() {
    var n = new Date();
    return iso(new Date(n.getFullYear(), n.getMonth(), n.getDate()));
  }
  function addDays(v, n) {
    var d = toDate(v);
    return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + Math.round(n)));
  }
  function daysBetween(a, b) {
    return Math.round((toDate(b) - toDate(a)) / DAY);
  }
  function ym(v) {
    return String(v).slice(0, 7);
  }
  function ymLabel(v) {
    var months = ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj',
      'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'];
    var p = String(v).split('-');
    return months[+p[1] - 1] + ' ' + p[0];
  }
  function ymShort(v) {
    var p = String(v).split('-');
    return p[1] + '/' + p[0].slice(2);
  }
  function fmtDate(v) {
    var d = toDate(v);
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear() + '.';
  }
  function relDays(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    n = Math.round(n);
    if (n < -1) return 'nedostaje ' + Math.abs(n) + ' d';
    if (n === -1) return 'nedostaje 1 d';
    if (n === 0) return 'danas';
    if (n === 1) return 'sutra';
    return 'za ' + n + ' d';
  }

  /* --- brojevi --- */
  function money(n, currency) {
    if (!isFinite(n)) n = 0;
    return n.toFixed(2).replace('.', ',') + ' ' + (currency || '€');
  }
  function qtyFmt(n, unit) {
    if (!isFinite(n)) n = 0;
    var s = Math.abs(n - Math.round(n)) < 0.001 ? String(Math.round(n)) : n.toFixed(2).replace(/0$/, '');
    return s.replace('.', ',') + ' ' + (unit || '');
  }
  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }
  function round2(n) {
    return Math.round(n * 100) / 100;
  }
  function sum(arr, pick) {
    return arr.reduce(function (a, x) { return a + (pick ? pick(x) : x); }, 0);
  }

  /* --- DOM --- */
  function el(sel, root) { return (root || document).querySelector(sel); }
  function els(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function on(root, event, sel, handler) {
    root.addEventListener(event, function (e) {
      var t = e.target.closest(sel);
      if (t && root.contains(t)) handler(e, t);
    });
  }

  /* Swipe gesta: lijevo = odbaci, desno = dodaj. Radi mišem i dodirom. */
  function attachSwipe(node, opts) {
    var startX = 0, startY = 0, dx = 0, active = false, locked = false;
    var THRESHOLD = 70;

    node.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button, input, select, a')) return;
      active = true; locked = false; dx = 0;
      startX = e.clientX; startY = e.clientY;
      node.setPointerCapture(e.pointerId);
      node.classList.add('swiping');
    });
    node.addEventListener('pointermove', function (e) {
      if (!active) return;
      var mx = e.clientX - startX, my = e.clientY - startY;
      if (!locked) {
        if (Math.abs(my) > Math.abs(mx) && Math.abs(my) > 8) { active = false; reset(); return; }
        if (Math.abs(mx) > 8) locked = true;
      }
      if (!locked) return;
      dx = mx;
      node.style.transform = 'translateX(' + dx + 'px)';
      node.dataset.swipe = dx > THRESHOLD ? 'right' : (dx < -THRESHOLD ? 'left' : '');
    });
    function finish() {
      if (!active) return;
      active = false;
      node.classList.remove('swiping');
      if (dx > THRESHOLD && opts.onRight) { fly(1, opts.onRight); }
      else if (dx < -THRESHOLD && opts.onLeft) { fly(-1, opts.onLeft); }
      else reset();
    }
    function fly(dir, cb) {
      node.style.transition = 'transform .18s ease, opacity .18s ease';
      node.style.transform = 'translateX(' + (dir * 400) + 'px)';
      node.style.opacity = '0';
      setTimeout(cb, 150);
    }
    function reset() {
      node.style.transition = 'transform .18s ease';
      node.style.transform = '';
      node.dataset.swipe = '';
      setTimeout(function () { node.style.transition = ''; }, 200);
    }
    node.addEventListener('pointerup', finish);
    node.addEventListener('pointercancel', function () { active = false; reset(); });
  }

  global.U = {
    DAY: DAY, uid: uid, iso: iso, today: today, addDays: addDays, daysBetween: daysBetween,
    toDate: toDate, ym: ym, ymLabel: ymLabel, ymShort: ymShort, fmtDate: fmtDate, relDays: relDays,
    money: money, qtyFmt: qtyFmt, clamp: clamp, round2: round2, sum: sum,
    el: el, els: els, esc: esc, on: on, attachSwipe: attachSwipe
  };
})(window);
