/**
 * Prime Section Hub - Scrolling Announcement Bar Component
 */
(function() {
  'use strict';

  function initScrollingAnnouncementBar(section) {
    if (!section) return;

    const wrap = section.querySelector('.sab-marquee-wrap');
    if (!wrap) return;

    const pauseOnHover = section.getAttribute('data-pause-on-hover') === 'true';
    if (pauseOnHover) {
      const tracks = section.querySelectorAll('.sab-track');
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
    document.querySelectorAll('.sab-section').forEach(initScrollingAnnouncementBar);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Customizer Support
  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      initScrollingAnnouncementBar(event.target.querySelector('.sab-section'));
    });
  }
})();
