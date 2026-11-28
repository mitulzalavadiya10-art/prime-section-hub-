/**
 * Prime Section Hub - Scrolling Text Marquee Component
 */
(function() {
  'use strict';

  function initScrollingTextMarquee(section) {
    if (!section) return;

    const wrap = section.querySelector('.stm-marquee-wrap');
    if (!wrap) return;

    const pauseOnHover = section.getAttribute('data-pause-on-hover') === 'true';
    if (pauseOnHover) {
      const tracks = section.querySelectorAll('.stm-track');
      wrap.addEventListener('mouseenter', function() {
        tracks.forEach(function(track) {
          track.style.animationPlayState = 'paused';
        });
      });

      wrap.addEventListener('mouseleave', function() {
        tracks.forEach(function(track) {
          track.style.animationPlayState = 'running';
        });
      });
    }
  }

  function initAll() {
    document.querySelectorAll('.stm-section').forEach(initScrollingTextMarquee);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initScrollingTextMarquee(event.target.querySelector('.stm-section'));
    });
  }
})();
