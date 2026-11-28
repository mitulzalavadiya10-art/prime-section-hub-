/*
  Prime Section Hub — Artisan Craft Story Banner
  Parallax scroll, fade-in animations, and Theme Editor listeners.
*/
(function () {
  'use strict';

  function initArtisanCraftBanner(sectionEl) {
    if (!sectionEl || sectionEl.dataset.acsbInit === 'true') return;
    sectionEl.dataset.acsbInit = 'true';

    var card = sectionEl.querySelector('.acsb-card');
    var bgImg = sectionEl.querySelector('.acsb-bg-img');

    // Smooth Entrance Fade-In via IntersectionObserver
    if ('IntersectionObserver' in window && card) {
      card.style.opacity = '0';
      card.style.transform = 'translateY(24px)';
      card.style.transition = 'opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';

      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.15 });

      observer.observe(sectionEl);
    }

    // Optional Subtle Parallax on Scroll (if enabled and desktop)
    var enableParallax = sectionEl.getAttribute('data-parallax') === 'true';
    if (enableParallax && bgImg && window.innerWidth > 768) {
      var scrollHandler = function () {
        var rect = sectionEl.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          var scrollPercent = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
          var translateY = (scrollPercent - 0.5) * 40;
          bgImg.style.transform = 'scale(1.08) translateY(' + translateY + 'px)';
        }
      };
      window.addEventListener('scroll', scrollHandler, { passive: true });

      sectionEl._cleanup = function() {
        window.removeEventListener('scroll', scrollHandler);
        delete sectionEl.dataset.acsbInit;
      };
    }
  }

  function initAll() {
    document.querySelectorAll('.acsb-section').forEach(initArtisanCraftBanner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Editor Live Updates
  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.acsb-section').forEach(function(el) {
      if (el._cleanup) el._cleanup();
    });
  });
})();
