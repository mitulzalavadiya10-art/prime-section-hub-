/**
 * Prime Section Hub - Minimal Trust Features Component
 */
(function() {
  'use strict';

  function initTrustFeatures(section) {
    if (!section) return;
  }

  function initAll() {
    document.querySelectorAll('.mtf-section').forEach(initTrustFeatures);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initTrustFeatures(event.target.querySelector('.mtf-section'));
    });
  }
})();
