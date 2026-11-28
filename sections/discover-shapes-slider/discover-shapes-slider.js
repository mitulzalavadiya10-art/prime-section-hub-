/*
  Prime Section Hub — Discover Shapes Slider
  Center-mode carousel: Pure Vanilla JS Infinite Loop.
  Features: Seamless infinite cloning, zero empty space on sides, drag/swipe,
  keyboard nav, synchronized text panel, dot indicators, Shopify Theme Editor support.
*/
(function () {
  'use strict';

  function initDiscoverShapes(wrap) {
    if (!wrap || wrap.dataset.dssInit === 'true') return;
    wrap.dataset.dssInit = 'true';

    var blockId      = wrap.id.replace('dss-', '');
    var trackWrapper = wrap.querySelector('#dss-track-' + blockId);
    var track        = trackWrapper ? trackWrapper.querySelector('.dss-track') : null;
    var rawSlides    = track ? Array.from(track.querySelectorAll('.dss-slide')) : [];
    var prevBtn      = wrap.querySelector('#dss-prev-' + blockId);
    var nextBtn      = wrap.querySelector('#dss-next-' + blockId);
    var panel        = wrap.querySelector('#dss-panel-' + blockId);
    var panelTitle   = wrap.querySelector('#dss-item-title-' + blockId);
    var panelDesc    = wrap.querySelector('#dss-item-desc-' + blockId);
    var panelLink    = wrap.querySelector('#dss-item-link-' + blockId);
    var dotsWrap     = wrap.querySelector('#dss-dots-' + blockId);
    var dots         = dotsWrap ? Array.from(dotsWrap.querySelectorAll('.dss-dot')) : [];

    var realCount = rawSlides.length;
    if (!track || realCount === 0) return;

    // ── Prepend & Append Clones for Seamless Infinite Looping ──
    var cloneCount = Math.min(realCount, 3);
    var headClones = [];
    var tailClones = [];

    // Clones of last items to prepend
    for (var i = realCount - cloneCount; i < realCount; i++) {
      var cloneHead = rawSlides[i].cloneNode(true);
      cloneHead.classList.add('dss-slide--clone');
      cloneHead.removeAttribute('id');
      headClones.push(cloneHead);
    }
    headClones.reverse().forEach(function (c) {
      track.insertBefore(c, track.firstChild);
    });

    // Clones of first items to append
    for (var j = 0; j < cloneCount; j++) {
      var cloneTail = rawSlides[j].cloneNode(true);
      cloneTail.classList.add('dss-slide--clone');
      cloneTail.removeAttribute('id');
      tailClones.push(cloneTail);
      track.appendChild(cloneTail);
    }

    var allSlides = Array.from(track.querySelectorAll('.dss-slide'));
    var activeRealIndex = 0;
    var currentPhysIndex = cloneCount; // physical index in allSlides
    var slideGap = parseInt(getComputedStyle(track).gap) || 16;
    var isDragging = false;
    var dragStartX = 0;
    var dragCurrentX = 0;
    var currentOffset = 0;
    var dragThreshold = 40;
    var transitionTimeout = null;

    wrap.classList.add('dss--visible');

    function getSlideWidth() {
      return allSlides[0] ? allSlides[0].offsetWidth : 0;
    }

    function getOffsetForPhysIndex(physIdx) {
      var slideW   = getSlideWidth();
      var wrapW    = trackWrapper.offsetWidth;
      var centerX  = wrapW / 2;
      var slideCenter = physIdx * (slideW + slideGap) + slideW / 2;
      return centerX - slideCenter;
    }

    function applyOffset(offset, animate) {
      track.style.transition = animate
        ? 'transform 0.42s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
        : 'none';
      track.style.transform = 'translateX(' + offset + 'px)';
    }

    function setActivePhysSlide(physIdx) {
      allSlides.forEach(function (s, i) {
        s.classList.toggle('dss-slide--active', i === physIdx);
      });
    }

    function updateDots(realIdx) {
      dots.forEach(function (d, i) {
        d.classList.toggle('dss-dot--active', i === realIdx);
      });
    }

    function updatePanel(realIdx, animate) {
      var slide = rawSlides[realIdx];
      if (!slide) return;

      var title = slide.dataset.title || '';
      var desc  = slide.dataset.desc  || '';
      var link  = slide.dataset.link  || '#';

      if (!animate) {
        if (panelTitle) panelTitle.textContent = title;
        if (panelDesc)  panelDesc.textContent  = desc;
        if (panelLink)  panelLink.href          = link;
        return;
      }

      if (panel) panel.classList.add('dss--fading');

      setTimeout(function () {
        if (panelTitle) panelTitle.textContent = title;
        if (panelDesc)  panelDesc.textContent  = desc;
        if (panelLink)  panelLink.href          = link;
        if (panel) panel.classList.remove('dss--fading');
      }, 200);
    }

    function goToPhysIndex(physIdx, animate) {
      if (typeof animate === 'undefined') animate = true;

      clearTimeout(transitionTimeout);
      currentPhysIndex = physIdx;
      currentOffset    = getOffsetForPhysIndex(physIdx);

      // Compute normalized real index
      var rawRealIndex = physIdx - cloneCount;
      activeRealIndex  = (rawRealIndex % realCount + realCount) % realCount;

      applyOffset(currentOffset, animate);
      setActivePhysSlide(physIdx);
      updateDots(activeRealIndex);
      updatePanel(activeRealIndex, animate);

      // Infinite Seamless Jump Check
      if (animate) {
        transitionTimeout = setTimeout(function () {
          if (currentPhysIndex >= realCount + cloneCount) {
            // Reached right clone boundary -> jump to start real slide
            currentPhysIndex = cloneCount;
            currentOffset = getOffsetForPhysIndex(currentPhysIndex);
            applyOffset(currentOffset, false);
            setActivePhysSlide(currentPhysIndex);
          } else if (currentPhysIndex < cloneCount) {
            // Reached left clone boundary -> jump to end real slide
            currentPhysIndex = realCount + cloneCount - 1;
            currentOffset = getOffsetForPhysIndex(currentPhysIndex);
            applyOffset(currentOffset, false);
            setActivePhysSlide(currentPhysIndex);
          }
        }, 430);
      }
    }

    function goToRealIndex(realIdx, animate) {
      var targetPhys = realIdx + cloneCount;
      goToPhysIndex(targetPhys, animate);
    }

    // ── Controls ──
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        goToPhysIndex(currentPhysIndex - 1, true);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        goToPhysIndex(currentPhysIndex + 1, true);
      });
    }

    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        var idx = parseInt(dot.dataset.index, 10);
        if (!isNaN(idx)) goToRealIndex(idx, true);
      });
    });

    allSlides.forEach(function (slide) {
      slide.addEventListener('click', function (e) {
        var physIdx = allSlides.indexOf(slide);
        if (physIdx === -1) return;

        if (physIdx !== currentPhysIndex) {
          e.preventDefault();
          goToPhysIndex(physIdx, true);
        } else {
          var link = slide.dataset.link;
          if (link && link !== '#') {
            window.location.href = link;
          }
        }
      });

      slide.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var physIdx = allSlides.indexOf(slide);
          if (physIdx !== -1) goToPhysIndex(physIdx, true);
        }
      });
    });

    // ── Drag / Swipe ──
    function onPointerDown(e) {
      if (e.button !== 0 && e.type === 'mousedown') return;
      isDragging   = true;
      dragStartX   = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
      dragCurrentX = dragStartX;
      trackWrapper.classList.add('dss--dragging');
      track.style.transition = 'none';

      window.addEventListener('mousemove', onPointerMove);
      window.addEventListener('touchmove', onPointerMove, { passive: true });
      window.addEventListener('mouseup', onPointerUp);
      window.addEventListener('touchend', onPointerUp);
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      dragCurrentX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
      var delta = dragCurrentX - dragStartX;
      applyOffset(currentOffset + delta, false);
    }

    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
      trackWrapper.classList.remove('dss--dragging');

      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchend', onPointerUp);

      var delta = dragCurrentX - dragStartX;
      var targetPhys = currentPhysIndex;

      if (Math.abs(delta) > dragThreshold) {
        targetPhys = delta < 0 ? currentPhysIndex + 1 : currentPhysIndex - 1;
      }

      goToPhysIndex(targetPhys, true);
    }

    trackWrapper.addEventListener('mousedown',  onPointerDown);
    trackWrapper.addEventListener('touchstart', onPointerDown, { passive: true });
    trackWrapper.addEventListener('dragstart', function (e) { e.preventDefault(); });

    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); goToPhysIndex(currentPhysIndex - 1, true); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goToPhysIndex(currentPhysIndex + 1, true); }
    });

    var resizeTimer;
    var onResize = function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        slideGap = parseInt(getComputedStyle(track).gap) || 16;
        goToPhysIndex(currentPhysIndex, false);
      }, 100);
    };
    window.addEventListener('resize', onResize);

    wrap._cleanup = function() {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchend', onPointerUp);
      delete wrap.dataset.dssInit;
    };

    // Start at real index 0 (physically centered with full items on left & right)
    goToRealIndex(0, false);
  }

  function initAll() {
    document.querySelectorAll('.dss-wrap').forEach(initDiscoverShapes);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load',   initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.dss-wrap').forEach(function(wrap) {
      if (wrap._cleanup) wrap._cleanup();
    });
  });
  document.addEventListener('shopify:block:select', function (e) {
    var blockEl = e.target ? e.target.closest('.dss-slide') : null;
    var wrap = e.target ? e.target.closest('.dss-wrap') : null;
    if (wrap && blockEl) {
      var allSlides = Array.from(wrap.querySelectorAll('.dss-slide'));
      var idx = allSlides.indexOf(blockEl);
      if (idx !== -1 && wrap._dssGoTo) wrap._dssGoTo(idx);
    }
  });

})();
