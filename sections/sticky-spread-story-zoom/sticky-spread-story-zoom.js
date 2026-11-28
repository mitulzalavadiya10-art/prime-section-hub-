/**
 * Prime Section Hub - Sticky Spread Zoom Story Animation Controller
 * Pure Pixel-Precision Responsive Architecture — Zero vw/vh in Layout Elements
 */

(function () {
  'use strict';

  function initSpreadZoomSection(section) {
    if (!section || section.dataset.initialized === 'true') return;
    section.dataset.initialized = 'true';

    var viewport = section.querySelector('.ssz-sticky-viewport');
    var track = section.querySelector('.ssz-cards-track');
    var centerCard = section.querySelector('.ssz-card--center');
    var left1 = section.querySelector('.ssz-card--left-1');
    var left2 = section.querySelector('.ssz-card--left-2');
    var right1 = section.querySelector('.ssz-card--right-1');
    var right2 = section.querySelector('.ssz-card--right-2');
    var backdrop = section.querySelector('.ssz-backdrop');
    var storyContent = section.querySelector('.ssz-story-content');
    var btn = section.querySelector('.ssz-btn');

    if (!viewport || !centerCard || !track) return;

    var rafId = null;
    var isDestroyed = false;

    // Computed properties in pure pixels
    var initialRadius = 28;
    var targetOverlayOpacity = 0.45;
    var spreadMultiplier = 1.0;
    var baseCenterW = 380;
    var baseCenterH = 540;
    var initialGap = 24;

    function getViewportDims() {
      // clientWidth on sticky viewport strictly excludes browser scrollbar width
      var w = viewport.clientWidth || document.documentElement.clientWidth || window.innerWidth;
      var h = viewport.clientHeight || window.innerHeight;
      return { w: w, h: h };
    }

    function refreshSettings() {
      var compStyle = window.getComputedStyle(section);
      initialRadius = parseFloat(compStyle.getPropertyValue('--ssz-card-radius')) || 28;
      targetOverlayOpacity = parseFloat(compStyle.getPropertyValue('--ssz-overlay-opacity')) || 0.45;
      spreadMultiplier = parseFloat(compStyle.getPropertyValue('--ssz-spread-multiplier')) || 1.0;

      var dims = getViewportDims();
      var winW = dims.w;

      if (winW <= 380) {
        initialRadius = Math.min(initialRadius, 18);
        initialGap = 6;
      } else if (winW <= 768) {
        initialRadius = Math.min(initialRadius, 22);
        initialGap = 8;
      } else if (winW <= 989) {
        initialRadius = Math.min(initialRadius, 24);
        initialGap = 12;
      } else if (winW <= 1199) {
        initialRadius = Math.min(initialRadius, 26);
        initialGap = 16;
      } else if (winW < 1600) {
        initialRadius = Math.min(initialRadius, 28);
        initialGap = 24;
      } else {
        initialRadius = Math.min(initialRadius, 32);
        initialGap = 36;
      }

      // Read natural rendered pixel dimensions from CSS media queries
      if (centerCard) {
        var prevW = centerCard.style.width;
        var prevH = centerCard.style.height;
        centerCard.style.width = '';
        centerCard.style.height = '';
        var cardRect = centerCard.getBoundingClientRect();
        baseCenterW = Math.round(cardRect.width) || (winW <= 768 ? 210 : (winW >= 1600 ? 440 : 380));
        baseCenterH = Math.round(cardRect.height) || (winW <= 768 ? 330 : (winW >= 1600 ? 620 : 540));
        centerCard.style.width = prevW;
        centerCard.style.height = prevH;
      } else {
        baseCenterW = winW <= 768 ? 210 : (winW >= 1600 ? 440 : 380);
        baseCenterH = winW <= 768 ? 330 : (winW >= 1600 ? 620 : 540);
      }
    }
    refreshSettings();

    // Smooth cubic easing (smoothstep)
    function smoothStep(t) {
      return t * t * (3 - 2 * t);
    }

    function update() {
      if (isDestroyed) return;

      var rect = section.getBoundingClientRect();
      var dims = getViewportDims();
      var winW = dims.w;
      var winH = dims.h;
      var totalScroll = rect.height - winH;

      if (totalScroll <= 0) {
        centerCard.style.width = '';
        centerCard.style.height = '';
        centerCard.style.borderRadius = initialRadius + 'px';
        centerCard.style.boxShadow = '';
        if (track) track.style.gap = '';
        if (backdrop) backdrop.style.opacity = '0';
        if (storyContent) {
          storyContent.style.opacity = '0';
          storyContent.style.transform = 'translate3d(0, 20px, 0)';
        }
        return;
      }

      var currentScroll = -rect.top;
      var rawProgress = Math.max(0, Math.min(1, currentScroll / totalScroll));

      // ─── Phase 1: Card Spread & Center Card Full Viewport Expansion ───
      var spreadEnd = 0.65;
      var rawSpread = Math.min(1, rawProgress / spreadEnd);
      var spreadNorm = smoothStep(rawSpread);

      var isMobile = winW <= 768;

      // Expand center card to exact pixel viewport width & height
      var currentW = baseCenterW + (winW - baseCenterW) * spreadNorm;
      var currentH = baseCenterH + (winH - baseCenterH) * spreadNorm;
      var currentRadius = Math.max(0, (1 - spreadNorm) * initialRadius);

      centerCard.style.width = Math.round(currentW) + 'px';
      centerCard.style.height = Math.round(currentH) + 'px';
      centerCard.style.borderRadius = Math.round(currentRadius) + 'px';
      centerCard.style.boxShadow = spreadNorm > 0.85 ? 'none' : '';

      // Gap smoothly collapses to 0px
      var currentGap = Math.max(0, (1 - spreadNorm) * initialGap);
      track.style.gap = Math.round(currentGap) + 'px';

      // Side cards fly outward horizontally and fade away in clean integer pixels
      var baseFly = 320;
      if (winW <= 768) {
        baseFly = 150;
      } else if (winW <= 1199) {
        baseFly = 220;
      } else if (winW < 1600) {
        baseFly = 320;
      } else {
        baseFly = 420;
      }
      baseFly = Math.round(baseFly * spreadMultiplier);

      var sideDist = Math.round(spreadNorm * baseFly);
      var sideHidden = spreadNorm >= 0.65;

      if (left2) {
        var xL2 = Math.round(-(sideDist * 1.5));
        left2.style.transform = 'translate3d(' + xL2 + 'px, 0, 0)';
        left2.style.opacity = Math.max(0, 1 - spreadNorm * 1.8).toFixed(3);
        left2.style.pointerEvents = sideHidden ? 'none' : '';
      }

      if (left1) {
        var xL1 = -sideDist;
        left1.style.transform = 'translate3d(' + xL1 + 'px, 0, 0)';
        left1.style.opacity = Math.max(0, 1 - spreadNorm * 1.6).toFixed(3);
        left1.style.pointerEvents = sideHidden ? 'none' : '';
      }

      if (right1) {
        var xR1 = sideDist;
        right1.style.transform = 'translate3d(' + xR1 + 'px, 0, 0)';
        right1.style.opacity = Math.max(0, 1 - spreadNorm * 1.6).toFixed(3);
        right1.style.pointerEvents = sideHidden ? 'none' : '';
      }

      if (right2) {
        var xR2 = Math.round(sideDist * 1.5);
        right2.style.transform = 'translate3d(' + xR2 + 'px, 0, 0)';
        right2.style.opacity = Math.max(0, 1 - spreadNorm * 1.8).toFixed(3);
        right2.style.pointerEvents = sideHidden ? 'none' : '';
      }

      // ─── Phase 2: Unscaled Story Content & Backdrop Reveal ──────────────────
      var revealStart = 0.50;
      var revealEnd = 0.88;
      var revealNorm = 0;

      if (rawProgress >= revealStart) {
        revealNorm = Math.min(1, (rawProgress - revealStart) / (revealEnd - revealStart));
      }

      var easedReveal = smoothStep(revealNorm);

      if (backdrop) {
        backdrop.style.opacity = (easedReveal * targetOverlayOpacity).toFixed(3);
      }

      if (storyContent) {
        storyContent.style.opacity = easedReveal.toFixed(3);
        var translateY = Math.round((1 - easedReveal) * 16);
        storyContent.style.transform = 'translate3d(0, ' + translateY + 'px, 0)';
      }

      if (btn) {
        btn.style.pointerEvents = easedReveal > 0.7 ? 'auto' : 'none';
      }
    }

    function onScroll() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    }

    function onResize() {
      refreshSettings();
      onScroll();
    }

    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('resize', onResize, { passive: true });

    // Initial render
    update();

    // Cleanup hook for Shopify section lifecycle
    section._sszCleanup = function () {
      isDestroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onResize);
      delete section.dataset.initialized;
    };
  }

  function initAll() {
    var sections = document.querySelectorAll('.ssz-section');
    sections.forEach(function (sec) {
      initSpreadZoomSection(sec);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Customizer hooks
  document.addEventListener('shopify:section:load', function (e) {
    var target = e.target;
    var sec = target.querySelector('.ssz-section') || (target.classList && target.classList.contains('ssz-section') ? target : null);
    if (sec) {
      if (sec._sszCleanup) sec._sszCleanup();
      initSpreadZoomSection(sec);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    var target = e.target;
    var sec = target.querySelector('.ssz-section') || (target.classList && target.classList.contains('ssz-section') ? target : null);
    if (sec && sec._sszCleanup) {
      sec._sszCleanup();
    }
  });

  document.addEventListener('shopify:section:select', function (e) {
    var target = e.target;
    var sec = target.querySelector('.ssz-section') || (target.classList && target.classList.contains('ssz-section') ? target : null);
    if (sec && !sec.dataset.initialized) {
      initSpreadZoomSection(sec);
    }
  });

})();
