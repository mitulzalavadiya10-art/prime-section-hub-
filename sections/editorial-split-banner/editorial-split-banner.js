/**
 * Prime Section Hub - Editorial Split Banner Component
 */
(function() {
  'use strict';

  function initEditorialSplitBanner(section) {
    if (!section) return;
  }

  function initAll() {
    document.querySelectorAll('.esb-section').forEach(initEditorialSplitBanner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initEditorialSplitBanner(event.target.querySelector('.esb-section'));
    });
  }
})();
