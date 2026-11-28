(function () {
  'use strict';

  function initExpandableMarqueeHero(section) {
    if (!section || section.dataset.emhInit === 'true') return;
    section.dataset.emhInit = 'true';

    const track = section.querySelector('.emh-track');
    const sticky = section.querySelector('.emh-sticky');
    const expandWrap = section.querySelector('.emh-expand-wrap');
    const mediaScrim = section.querySelector('.emh-media-scrim');
    const overlayContent = section.querySelector('.emh-overlay-content');
    const marqueePill = section.querySelector('.emh-marquee-pill');

    if (!track || !sticky || !expandWrap) return;

    let targetProgress = 0;
    let currentProgress = 0;
    let animFrameId = null;
    let isRunning = false;
    let isIntersecting = true;

    function updateExpansion() {
      const screenW = sticky.clientWidth || window.innerWidth;
      const screenH = sticky.clientHeight || window.innerHeight;

      // Starting circle diameter: 64px on mobile, 80px on desktop
      const startSize = screenW <= 768 ? 64 : 80;
      const startRadius = startSize / 2;

      // Smooth interpolation of width, height, and border-radius
      const currentWidth = startSize + (screenW - startSize) * currentProgress;
      const currentHeight = startSize + (screenH - startSize) * currentProgress;
      const currentRadius = startRadius * Math.max(0, 1 - Math.pow(currentProgress, 0.5));

      expandWrap.style.width = currentWidth.toFixed(1) + 'px';
      expandWrap.style.height = currentHeight.toFixed(1) + 'px';
      expandWrap.style.borderRadius = currentRadius.toFixed(1) + 'px';

      // Scrim overlay opacity (smoothly fades in as media expands past 25%)
      if (mediaScrim) {
        const scrimOpacity = currentProgress > 0.25 ? Math.min(1, (currentProgress - 0.25) * 1.6) : 0;
        mediaScrim.style.opacity = scrimOpacity.toFixed(2);
      }

      // Marquee pill opacity (smoothly fades out as media expands past 50%)
      if (marqueePill) {
        const pillOpacity = currentProgress > 0.5 ? Math.max(0, 1 - (currentProgress - 0.5) * 2.5) : 1;
        marqueePill.style.opacity = pillOpacity.toFixed(2);
      }

      // Hero content overlay: reveal when expanded (progress >= 0.7)
      if (overlayContent) {
        if (currentProgress >= 0.7) {
          overlayContent.classList.add('emh-visible');
        } else {
          overlayContent.classList.remove('emh-visible');
        }
      }
    }

    function renderLoop() {
      const diff = targetProgress - currentProgress;
      currentProgress += diff * 0.14;

      if (Math.abs(diff) < 0.0005) {
        currentProgress = targetProgress;
      }

      updateExpansion();

      if (Math.abs(targetProgress - currentProgress) > 0.0005) {
        animFrameId = requestAnimationFrame(renderLoop);
        isRunning = true;
      } else {
        isRunning = false;
      }
    }

    function onScroll() {
      if (!isIntersecting && !window.Shopify?.designMode) return;

      const rect = track.getBoundingClientRect();
      const windowH = window.innerHeight || document.documentElement.clientHeight;
      const totalScrollable = rect.height - windowH;

      if (totalScrollable <= 0) return;

      const rawProgress = -rect.top / totalScrollable;
      targetProgress = Math.max(0, Math.min(1, rawProgress));

      if (!isRunning) {
        isRunning = true;
        animFrameId = requestAnimationFrame(renderLoop);
      }
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          isIntersecting = entry.isIntersecting;
          if (isIntersecting) {
            onScroll();
          }
        });
      },
      { threshold: 0.01 }
    );
    observer.observe(section);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      onScroll();
      updateExpansion();
    }, { passive: true });

    // Initial render
    onScroll();
    renderLoop();

    section._emhCleanup = function () {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateExpansion);
      section.dataset.emhInit = 'false';
    };
  }

  function loadAllSections() {
    document.querySelectorAll('.emh-section').forEach(initExpandableMarqueeHero);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  // Shopify Theme Editor dynamic lifecycle hooks
  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const emh = e.target.querySelector('.emh-section') || (e.target.classList.contains('emh-section') ? e.target : null);
      if (emh) {
        if (emh._emhCleanup) emh._emhCleanup();
        initExpandableMarqueeHero(emh);
      }
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const emh = e.target.querySelector('.emh-section') || (e.target.classList.contains('emh-section') ? e.target : null);
      if (emh && emh._emhCleanup) {
        emh._emhCleanup();
      }
    }
  });

  document.addEventListener('shopify:section:select', function (e) {
    if (e.target) {
      const emh = e.target.querySelector('.emh-section') || (e.target.classList.contains('emh-section') ? e.target : null);
      if (emh) {
        if (emh._emhCleanup) emh._emhCleanup();
        initExpandableMarqueeHero(emh);
      }
    }
  });
})();
