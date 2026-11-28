/* Sticky Review Grid Pinned Viewport Scroll Engine */
(function () {
  'use strict';

  function initStickyReviewGrid() {
    const tracks = document.querySelectorAll('.srg-track');
    if (!tracks.length) return;

    tracks.forEach((track) => {
      if (track.dataset.srgInit === 'true') return;
      track.dataset.srgInit = 'true';

      const grid = track.querySelector('[data-srg-grid]');
      if (!grid) return;

      const leftCol = track.querySelector('.srg-col--left');
      const centerCol = track.querySelector('.srg-col--center');
      const rightCol = track.querySelector('.srg-col--right');

      let targetProgress = 0;
      let currentProgress = 0;
      let isRunning = false;
      const lerpFactor = 0.08;

      function render() {
        if (window.innerWidth < 768) {
          if (leftCol) leftCol.style.transform = '';
          if (centerCol) centerCol.style.transform = '';
          if (rightCol) rightCol.style.transform = '';
          isRunning = false;
          return;
        }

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

        // Smooth LERP (Linear Interpolation) for 60fps card movement
        const diff = targetProgress - currentProgress;
        currentProgress += diff * lerpFactor;

        if (Math.abs(diff) < 0.0001) {
          currentProgress = targetProgress;
        }

        // Scrub column tracks upward through pinned viewport with generous vertical travel
        const scrollDist = windowH * 3.2;
        const leftY = (currentProgress - 0.15) * -scrollDist;
        const centerY = (currentProgress - 0.15) * -scrollDist * 1.12;
        const rightY = (currentProgress - 0.15) * -scrollDist * 0.95;

        if (leftCol) leftCol.style.transform = `translate3d(0, ${leftY.toFixed(2)}px, 0)`;
        if (centerCol) centerCol.style.transform = `translate3d(0, ${centerY.toFixed(2)}px, 0)`;
        if (rightCol) rightCol.style.transform = `translate3d(0, ${rightY.toFixed(2)}px, 0)`;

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

      track._srgCleanup = function () {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        track.dataset.srgInit = 'false';
      };
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStickyReviewGrid);
  } else {
    initStickyReviewGrid();
  }

  // Dynamic reload support in Shopify Theme Editor
  document.addEventListener('shopify:section:load', function (e) {
    if (e.target && e.target.querySelector && e.target.querySelector('.srg-track')) {
      const trk = e.target.querySelector('.srg-track');
      if (trk && trk._srgCleanup) trk._srgCleanup();
    }
    setTimeout(initStickyReviewGrid, 50);
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target && e.target.querySelector && e.target.querySelector('.srg-track')) {
      const trk = e.target.querySelector('.srg-track');
      if (trk && trk._srgCleanup) trk._srgCleanup();
    }
  });

  document.addEventListener('shopify:section:select', function () {
    setTimeout(initStickyReviewGrid, 50);
  });
  document.addEventListener('shopify:section:reorder', function () {
    setTimeout(initStickyReviewGrid, 50);
  });
})();
