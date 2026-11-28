/**
 * Sticky Collection Reveal Engine — Ultra Smooth 1-to-1 Scroll-Bound LERP Physics
 * Cards move up smoothly in direct 1-to-1 response as user scrolls down!
 */

(function () {
  'use strict';

  function initStickyCollectionReveal() {
    const tracks = document.querySelectorAll('.sticky-collection-reveal-track');
    if (!tracks.length) return;

    tracks.forEach(function (track) {
      if (track.dataset.scrInitialized === 'true') return;
      track.dataset.scrInitialized = 'true';

      const cards = Array.from(track.querySelectorAll('.sticky-collection-reveal-card'));
      const count = cards.length;
      if (!count) return;

      const isMobile = window.innerWidth <= 990;

      // Mobile: fallback to clean layout with all cards revealed
      if (isMobile) {
        cards.forEach(function (card) {
          card.style.transform = 'none';
          card.style.opacity = '1';
          const video = card.querySelector('video');
          if (video && video.paused) {
            video.play().catch(function () {});
          }
        });
        return;
      }

      const pacing = track.getAttribute('data-pacing') || 'slow';
      let lerpFactor = 0.08; // Default Smooth LERP
      if (pacing === 'normal') lerpFactor = 0.12;
      if (pacing === 'fast') lerpFactor = 0.18;

      let targetProgress = 0;
      let currentProgress = 0;
      let isRunning = false;

      function render() {
        const rect = track.getBoundingClientRect();
        const windowH = window.innerHeight || document.documentElement.clientHeight;
        const totalScrollable = rect.height - windowH;

        if (totalScrollable <= 0) {
          cards.forEach(function (c) {
            c.style.transform = 'none';
            c.style.opacity = '1';
          });
          isRunning = false;
          return;
        }

        const rawProgress = -rect.top / totalScrollable;
        targetProgress = Math.max(0, Math.min(1, rawProgress));

        // Smooth LERP (Linear Interpolation) for buttery motion
        const diff = targetProgress - currentProgress;
        currentProgress += diff * lerpFactor;

        if (Math.abs(diff) < 0.0001) {
          currentProgress = targetProgress;
        }

        // Direct 1-to-1 Scroll-Bound Motion Timeline per card
        const pStart = 0.02;
        const pEnd = 0.90;
        const totalSpan = pEnd - pStart;
        const slice = totalSpan / (count - 1 || 1);

        cards.forEach(function (card, index) {
          const video = card.querySelector('video');

          if (index === 0) {
            // First card is always locked at top
            card.style.transform = 'translate3d(0, 0px, 0) scale(1)';
            card.style.opacity = '1';
            if (video && video.paused) video.play().catch(function () {});
          } else {
            const cardStart = pStart + (index - 1) * slice;
            const cardEnd = cardStart + slice;

            if (currentProgress <= cardStart) {
              // Below viewport
              card.style.transform = 'translate3d(0, 110px, 0) scale(0.94)';
              card.style.opacity = '0';
            } else if (currentProgress >= cardEnd) {
              // Fully revealed
              card.style.transform = 'translate3d(0, 0px, 0) scale(1)';
              card.style.opacity = '1';
              if (video && video.paused) video.play().catch(function () {});
            } else {
              // Continuous 1-to-1 Scroll-Bound Easing
              const subProg = (currentProgress - cardStart) / (cardEnd - cardStart);
              // Hermite S-curve velocity easing
              const ease = subProg * subProg * (3 - 2 * subProg);
              const translateY = (1 - ease) * 110;
              const scale = 0.94 + ease * 0.06;
              const opacity = ease;

              card.style.transform = 'translate3d(0, ' + translateY.toFixed(2) + 'px, 0) scale(' + scale.toFixed(3) + ')';
              card.style.opacity = opacity.toFixed(3);

              if (video && video.paused && subProg > 0.2) video.play().catch(function () {});
            }
          }
        });

        if (Math.abs(targetProgress - currentProgress) > 0.0001 || (rect.top <= windowH && rect.bottom >= 0)) {
          requestAnimationFrame(render);
          isRunning = true;
        } else {
          isRunning = false;
        }
      }

      function onScroll() {
        if (!isRunning) {
          isRunning = true;
          requestAnimationFrame(render);
        }
      }

      render();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });

      track._scrCleanup = function () {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        track.dataset.scrInitialized = 'false';
      };
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStickyCollectionReveal);
  } else {
    initStickyCollectionReveal();
  }

  // Shopify Theme Editor Support
  document.addEventListener('shopify:section:load', function (e) {
    if (e.target && e.target.querySelector && e.target.querySelector('.sticky-collection-reveal-track')) {
      const trk = e.target.querySelector('.sticky-collection-reveal-track');
      if (trk && trk._scrCleanup) trk._scrCleanup();
    }
    setTimeout(initStickyCollectionReveal, 60);
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target && e.target.querySelector && e.target.querySelector('.sticky-collection-reveal-track')) {
      const trk = e.target.querySelector('.sticky-collection-reveal-track');
      if (trk && trk._scrCleanup) trk._scrCleanup();
    }
  });

  document.addEventListener('shopify:section:select', function () {
    setTimeout(initStickyCollectionReveal, 60);
  });

  document.addEventListener('shopify:block:select', function (event) {
    const card = event.target.closest('.sticky-collection-reveal-card');
    if (card) {
      card.style.transform = 'translate3d(0, 0px, 0) scale(1)';
      card.style.opacity = '1';
    }
  });
})();
