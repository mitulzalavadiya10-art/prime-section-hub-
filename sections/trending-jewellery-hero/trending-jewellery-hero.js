/**
 * Prime Section Hub - Trending Jewellery Hero Component
 */
(function() {
  'use strict';

  function initTrendingHero(section) {
    if (!section) return;
  }

  function initAll() {
    document.querySelectorAll('.tjh-section').forEach(initTrendingHero);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initTrendingHero(event.target.querySelector('.tjh-section'));
    });
  }
})();
