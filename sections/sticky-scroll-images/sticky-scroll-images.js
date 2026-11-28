/**
 * Sticky Scroll Images — Ultra-Smooth LERP Physics & Easing Controller
 * Supports dynamic scroll pacing (Slow & Cinematic, Normal, Fast) and dynamic N-blocks.
 */
(function () {
  'use strict';

  function initSsi() {
    const tracks = document.querySelectorAll('.ssi-track');
    if (!tracks.length) return;

    tracks.forEach(function (track) {
      if (track.dataset.ssiInit === 'true') return;
      track.dataset.ssiInit = 'true';

      const screen = track.querySelector('.ssi-sticky-screen');
      if (!screen) return;

      const mediaItems = Array.from(track.querySelectorAll('.ssi-image-container'));
      const count = mediaItems.length;
      const pacing = track.getAttribute('data-pacing') || 'slow';

      // Dynamic LERP factor based on user's selected speed/pacing
      let lerpFactor = 0.055; // Default Slow & Cinematic
      if (pacing === 'normal') {
        lerpFactor = 0.08;
      } else if (pacing === 'fast') {
        lerpFactor = 0.12;
      }

      let targetProgress = 0;
      let currentProgress = 0;
      let isRunning = false;
      let rafId = null;

      function render() {
        const rect = track.getBoundingClientRect();
        const windowH = window.innerHeight || document.documentElement.clientHeight;
        const totalScrollable = rect.height - windowH;

        if (totalScrollable <= 0) {
          isRunning = false;
          return;
        }

        // Calculate raw target progress from scroll offset
        const rawProgress = -rect.top / totalScrollable;
        targetProgress = Math.max(0, Math.min(1, rawProgress));

        // Smooth LERP (Linear Interpolation)
        const diff = targetProgress - currentProgress;
        currentProgress += diff * lerpFactor;

        // Snap when settling
        if (Math.abs(diff) < 0.00005) {
          currentProgress = targetProgress;
        }

        // 1. PINNING ENGINE
        if (rect.top <= 0 && rect.bottom >= windowH) {
          // Inside scroll transformation window -> Pin fixed to viewport top
          screen.style.position = 'fixed';
          screen.style.top = '0px';
          screen.style.bottom = 'auto';
          screen.style.left = rect.left + 'px';
          screen.style.width = rect.width + 'px';
        } else if (rect.bottom < windowH) {
          // Passed section bottom -> Lock to bottom of outer track
          screen.style.position = 'absolute';
          screen.style.top = 'auto';
          screen.style.bottom = '0px';
          screen.style.left = '0px';
          screen.style.width = '100%';
        } else {
          // Before section reaches top -> Lock to top of outer track
          screen.style.position = 'absolute';
          screen.style.top = '0px';
          screen.style.bottom = 'auto';
          screen.style.left = '0px';
          screen.style.width = '100%';
        }

        // 2. DYNAMIC SEQUENTIAL TIMELINE FOR N BLOCKS WITH PHYSICS
        if (count > 0) {
          const pStart = 0.06;
          const pEnd = 0.92;
          const activeSpan = pEnd - pStart;
          const slice = activeSpan / count;

          // Subtle momentum tilt based on scroll velocity
          const velocity = Math.max(-1, Math.min(1, diff * 12));

          mediaItems.forEach(function (item, index) {
            const itemStart = pStart + index * slice;
            const itemEnd = itemStart + slice;
            const baseTilt = parseFloat(item.getAttribute('data-tilt')) || 0;

            let yVh;
            let dynamicScale = 1;
            let dynamicRot = baseTilt;

            if (currentProgress <= itemStart) {
              yVh = 150; // Far below visible viewport
            } else if (currentProgress >= itemEnd) {
              yVh = -150; // Far above visible viewport
            } else {
              const subProgress = (currentProgress - itemStart) / (itemEnd - itemStart);
              // Hermite S-curve velocity easing for organic acceleration and deceleration
              const easeSub = subProgress * subProgress * (3 - 2 * subProgress);
              yVh = 150 - easeSub * 300;

              // Subtle 3.5% depth pop when item passes through screen center
              const midDist = 1 - Math.abs(subProgress - 0.5) * 2;
              dynamicScale = 1 + Math.max(0, midDist) * 0.035;

              // Dynamic tilt momentum
              dynamicRot = baseTilt + velocity * 1.5;
            }

            item.style.transform =
              'translate3d(0, ' +
              yVh.toFixed(2) +
              'vh, 0) rotate(' +
              dynamicRot.toFixed(2) +
              'deg) scale(' +
              dynamicScale.toFixed(3) +
              ')';
          });
        }

        // Keep loop running if still interpolating or scrolling in view
        if (Math.abs(targetProgress - currentProgress) > 0.00005 || (rect.top <= windowH && rect.bottom >= 0)) {
          rafId = window.requestAnimationFrame(render);
          isRunning = true;
        } else {
          isRunning = false;
        }
      }

      function onScroll() {
        if (!isRunning) {
          isRunning = true;
          rafId = window.requestAnimationFrame(render);
        }
      }

      // Initial layout render
      render();

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });

      track._ssiCleanup = function () {
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        track.dataset.ssiInit = 'false';
      };
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSsi);
  } else {
    initSsi();
  }

  // Dynamic reload support in Shopify Theme Editor
  document.addEventListener('shopify:section:load', function (e) {
    if (e.target && e.target.querySelector && e.target.querySelector('.ssi-track')) {
      const trk = e.target.querySelector('.ssi-track');
      if (trk && trk._ssiCleanup) trk._ssiCleanup();
    }
    setTimeout(initSsi, 50);
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target && e.target.querySelector && e.target.querySelector('.ssi-track')) {
      const trk = e.target.querySelector('.ssi-track');
      if (trk && trk._ssiCleanup) trk._ssiCleanup();
    }
  });
})();
