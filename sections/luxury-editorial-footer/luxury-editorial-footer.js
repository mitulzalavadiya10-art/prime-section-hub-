/**
 * Prime Section Hub - Luxury Editorial Footer Component
 */
(function() {
  'use strict';

  function initFooter(section) {
    if (!section) return;
    if (section.dataset.initialized === 'true') return;
    section.dataset.initialized = 'true';

    var bttBtn = section.querySelector('.lef-back-to-top');
    if (bttBtn) {
      var scrollHandler = function() {
        if (window.scrollY > 300) {
          bttBtn.classList.add('visible');
        } else {
          bttBtn.classList.remove('visible');
        }
      };
      window.addEventListener('scroll', scrollHandler, { passive: true });

      section._cleanup = function() {
        window.removeEventListener('scroll', scrollHandler);
        delete section.dataset.initialized;
      };

      bttBtn.addEventListener('click', function(e) {
        e.preventDefault();
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      });
    }
  }

  function initAll() {
    document.querySelectorAll('.lef-footer').forEach(initFooter);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initFooter(event.target.querySelector('.lef-footer'));
    });
    document.addEventListener('shopify:section:unload', function(event) {
      document.querySelectorAll('.lef-footer').forEach(function(f) {
        if (f._cleanup) f._cleanup();
      });
    });
  }
})();
