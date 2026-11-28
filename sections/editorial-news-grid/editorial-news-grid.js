/**
 * Prime Section Hub - Editorial News Grid Component
 */
(function() {
  'use strict';

  function initNewsGrid(section) {
    if (!section) return;
  }

  function initAll() {
    document.querySelectorAll('.eng-section').forEach(initNewsGrid);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initNewsGrid(event.target.querySelector('.eng-section'));
    });
  }
})();
