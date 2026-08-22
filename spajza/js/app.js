/* Špajza — pokretanje aplikacije i globalno vezanje događaja. */
(function () {
  'use strict';

  function delegate(type, attr) {
    document.addEventListener(type, function (e) {
      var t = e.target.closest ? e.target.closest('[data-' + attr + ']') : null;
      if (!t) return;
      var name = t.dataset[attr];
      if (UI.actions[name]) UI.actions[name](t, e);
    });
  }

  function boot() {
    Store.load();
    delegate('change', 'change');
    delegate('input', 'input');

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var t = e.target;
      if (t && t.id === 'addname') { e.preventDefault(); UI.actions['add-named'](t, e); }
      if (t && t.id === 'np-name') {
        var ok = document.querySelector('[data-act="sheet-ok"]');
        if (ok) { e.preventDefault(); ok.click(); }
      }
    });

    UI.init();

    /* build:strip-start */
    // PWA: samo kad je posluženo preko http(s), ne s lokalne datoteke
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* nije presudno */ });
    }
    /* build:strip-end */

    // podsjetnici se provjere i pri povratku u aplikaciju
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { UI.render(); UI.maybeNotify(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
