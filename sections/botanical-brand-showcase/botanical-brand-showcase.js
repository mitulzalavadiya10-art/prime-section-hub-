/**
 * Botanical Brand Showcase JS
 * Handles responsive layout initialization and optional interactive hover effects.
 */

(function () {
  'use strict';

  function initBotanicalBrandShowcase() {
    const sections = document.querySelectorAll('.bbs-section-wrapper');
    sections.forEach((section) => {
      // Ensure smooth flex centering calculation on initial render
      const grid = section.querySelector('.bbs-logo-grid');
      if (grid) {
        grid.style.visibility = 'visible';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBotanicalBrandShowcase);
  } else {
    initBotanicalBrandShowcase();
  }

  document.addEventListener('shopify:section:load', initBotanicalBrandShowcase);
})();
