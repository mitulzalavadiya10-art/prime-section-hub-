/*
  Prime Section Hub — Grown Brilliance Luxury Footer
  Vanilla JS for mobile accordion toggles and Shopify Theme Editor support.
*/
(function () {
  'use strict';

  function initGrownBrillianceFooter(wrap) {
    if (!wrap || wrap.dataset.gbfInit === 'true') return;
    wrap.dataset.gbfInit = 'true';

    // ── MOBILE ACCORDION TOGGLE ──
    var accHeaders = wrap.querySelectorAll('.gbf-acc-header');

    accHeaders.forEach(function (header) {
      header.addEventListener('click', function () {
        var accItem = header.closest('.gbf-acc-item');
        if (!accItem) return;

        var isOpen = accItem.classList.contains('is-open');

        // Close other accordion items
        var allItems = wrap.querySelectorAll('.gbf-acc-item');
        allItems.forEach(function (item) {
          if (item !== accItem) {
            item.classList.remove('is-open');
            var h = item.querySelector('.gbf-acc-header');
            if (h) h.setAttribute('aria-expanded', 'false');
          }
        });

        // Toggle clicked accordion item
        if (isOpen) {
          accItem.classList.remove('is-open');
          header.setAttribute('aria-expanded', 'false');
        } else {
          accItem.classList.add('is-open');
          header.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  function initAll() {
    document.querySelectorAll('.gbf-wrap').forEach(initGrownBrillianceFooter);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load',   initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:block:select', function (e) {
    var blockEl = e.target ? e.target.closest('.gbf-acc-item') : null;
    var wrap = e.target ? e.target.closest('.gbf-wrap') : null;
    if (wrap && blockEl) {
      blockEl.classList.add('is-open');
      var h = blockEl.querySelector('.gbf-acc-header');
      if (h) h.setAttribute('aria-expanded', 'true');
    }
  });

})();
