/**
 * Prime Section Hub - Tiered Gift Promo Banner Component
 */
(function() {
  'use strict';

  function initGiftPromoBanner(section) {
    if (!section) return;
  }

  function initAll() {
    document.querySelectorAll('.tgp-section').forEach(initGiftPromoBanner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initGiftPromoBanner(event.target.querySelector('.tgp-section'));
    });
  }
})();
