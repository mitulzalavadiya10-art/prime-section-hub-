/**
 * Prime Section Hub - Shop Stud Showcase Component
 */
(function() {
  'use strict';

  function initShopStudShowcase(section) {
    if (!section) return;
  }

  function initAll() {
    document.querySelectorAll('.sss-section').forEach(initShopStudShowcase);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initShopStudShowcase(event.target.querySelector('.sss-section'));
    });
  }
})();
