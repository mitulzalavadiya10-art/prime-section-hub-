/*
  Prime Section Hub — Prestige Luxury Dark Footer
  Mobile accordion dropdowns, newsletter submit & Theme Editor listeners.
*/
(function () {
  'use strict';

  function initPrestigeFooter(sectionEl) {
    if (!sectionEl || sectionEl.dataset.plfInit === 'true') return;
    sectionEl.dataset.plfInit = 'true';

    // Newsletter submit feedback
    var form = sectionEl.querySelector('.plf-form');
    if (form) {
      form.addEventListener('submit', function () {
        var btn = form.querySelector('.plf-btn');
        if (btn) {
          btn.style.opacity = '0.7';
          btn.innerText = '...';
        }
      });
    }

    // Accordions for Mobile (Default closed)
    var accordionItems = sectionEl.querySelectorAll('.plf-accordion-item');
    accordionItems.forEach(function (item) {
      var trigger = item.querySelector('.plf-accordion-trigger');
      if (!trigger) return;

      trigger.addEventListener('click', function (e) {
        if (window.innerWidth > 768) return; // Desktop remains always open
        e.preventDefault();

        var isOpen = item.classList.contains('is-open');

        // Close other accordion items for clean single-expand behavior
        accordionItems.forEach(function (other) {
          if (other !== item) {
            other.classList.remove('is-open');
            var otherTrigger = other.querySelector('.plf-accordion-trigger');
            if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
          }
        });

        if (isOpen) {
          item.classList.remove('is-open');
          trigger.setAttribute('aria-expanded', 'false');
        } else {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  function initAll() {
    document.querySelectorAll('.plf-footer').forEach(initPrestigeFooter);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  var onResize = function () {
    if (window.innerWidth > 768) {
      var items = document.querySelectorAll('.plf-accordion-item');
      if (items.length > 0) {
        items.forEach(function (item) {
          item.classList.remove('is-open');
        });
      }
    }
  };
  window.addEventListener('resize', onResize, { passive: true });

  // Shopify Theme Editor Live Support
  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:section:unload', function () {
    if (document.querySelectorAll('.plf-footer').length === 0) {
      window.removeEventListener('resize', onResize);
    }
  });
  document.addEventListener('shopify:block:select', function (e) {
    var blockEl = e.target;
    if (blockEl) {
      var item = blockEl.querySelector('.plf-accordion-item') || blockEl.closest('.plf-accordion-item');
      if (item) {
        item.classList.add('is-open');
        var trigger = item.querySelector('.plf-accordion-trigger');
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
      }
    }
  });
})();
