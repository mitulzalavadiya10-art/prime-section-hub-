/**
 * Cursor Trail Hero — Fluid Agency Cursor Trail Engine
 * Refined cinematic animation with live dynamic settings reactivity,
 * snappy decay, velocity drift, and full Shopify Theme Editor event synchronization.
 */
(function () {
  'use strict';

  function initCursorTrailHero(section) {
    if (!section) return;

    // If section was already initialized, clean up previous instances first
    if (section._cthCleanup) {
      section._cthCleanup();
    }
    section.dataset.cthInit = 'true';

    const stage = section.querySelector('.cth-trail-stage');
    if (!stage) return;

    let poolSources = Array.from(section.querySelectorAll('.cth-trail-source'));
    if (poolSources.length === 0) return;

    let lastX = -9999;
    let lastY = -9999;
    let sourceIndex = 0;
    let activeCards = [];
    let isIntersecting = true;
    let idleTimer = null;
    let zIndexCounter = 10;

    // Function to refresh image sources dynamically (e.g. when blocks change)
    function refreshSources() {
      poolSources = Array.from(section.querySelectorAll('.cth-trail-source'));
    }

    function removeCard(card) {
      if (!card || card._isLeaving) return;
      card._isLeaving = true;
      if (card._timer) clearTimeout(card._timer);

      card.classList.add('cth-trail-card--leave');

      setTimeout(function () {
        if (card.parentNode === stage) {
          stage.removeChild(card);
        }
        activeCards = activeCards.filter(function (c) {
          return c !== card;
        });
      }, 300);
    }

    function spawnCard(x, y, vx, vy) {
      if (!isIntersecting || poolSources.length === 0) return;

      // Always read live attributes from section DOM so Theme Editor slider edits apply instantly
      const cardLifetime = parseFloat(section.getAttribute('data-card-lifetime')) || 600;
      const maxCards = parseInt(section.getAttribute('data-max-cards'), 10) || 5;
      const rotationRange = parseFloat(section.getAttribute('data-rotation-range')) || 10;

      const sourceEl = poolSources[sourceIndex % poolSources.length];
      sourceIndex++;

      const card = document.createElement('div');
      card.className = 'cth-trail-card';

      // Subtle tilt
      const rot = (Math.random() * 2 - 1) * rotationRange;
      card.style.setProperty('--cth-card-rot', rot.toFixed(1) + 'deg');

      // Subtle directional drift
      const driftX = Math.max(-25, Math.min(25, vx * 0.15));
      const driftY = Math.max(-25, Math.min(25, vy * 0.15));
      card.style.setProperty('--cth-drift-x', driftX.toFixed(1) + 'px');
      card.style.setProperty('--cth-drift-y', driftY.toFixed(1) + 'px');

      card.style.left = x + 'px';
      card.style.top = y + 'px';
      zIndexCounter++;
      card.style.zIndex = zIndexCounter.toString();

      const imgSrc = sourceEl.getAttribute('data-src');
      const altText = sourceEl.getAttribute('data-alt') || 'Showcase';
      const placeholderIdx = sourceEl.getAttribute('data-placeholder') || '0';

      if (imgSrc && imgSrc.trim() !== '') {
        const img = document.createElement('img');
        img.className = 'cth-trail-img';
        img.src = imgSrc;
        img.alt = altText;
        img.loading = 'eager';
        card.appendChild(img);
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'cth-card-placeholder cth-card-placeholder--' + (parseInt(placeholderIdx, 10) % 5);
        placeholder.innerHTML = '<div class="cth-placeholder-inner"><span>IMAGE ' + ((sourceIndex % poolSources.length) + 1).toString().padStart(2, '0') + '</span></div>';
        card.appendChild(placeholder);
      }

      stage.appendChild(card);

      // Smooth pop-in
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          card.classList.add('cth-trail-card--active');
          card.style.transform = 'translate(-50%, -50%) scale(1) rotate(' + rot.toFixed(1) + 'deg)';
        });
      });

      // Scheduled natural expiration
      card._timer = setTimeout(function () {
        removeCard(card);
      }, cardLifetime);

      activeCards.push(card);

      // Max cards limit enforcement
      if (activeCards.length > maxCards) {
        removeCard(activeCards[0]);
      }
    }

    function onPointerMove(e) {
      const rect = section.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;

      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);

      // Live distance threshold
      const distanceThreshold = parseFloat(section.getAttribute('data-distance-threshold')) || 110;

      if (dist >= distanceThreshold) {
        spawnCard(x, y, dx, dy);
        lastX = x;
        lastY = y;
      }

      // Idle auto-decay: when mouse stops, fade away
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(function () {
        activeCards.forEach(function (c) {
          removeCard(c);
        });
      }, 260);
    }

    function onPointerLeave() {
      lastX = -9999;
      lastY = -9999;
      if (idleTimer) clearTimeout(idleTimer);
      activeCards.forEach(function (card) {
        removeCard(card);
      });
    }

    function onTouchMove(e) {
      if (e.touches && e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = section.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;

        if (x >= 0 && y >= 0 && x <= rect.width && y <= rect.height) {
          const dx = x - lastX;
          const dy = y - lastY;
          const dist = Math.hypot(dx, dy);
          const distanceThreshold = parseFloat(section.getAttribute('data-distance-threshold')) || 110;

          if (dist >= distanceThreshold * 0.85) {
            spawnCard(x, y, dx, dy);
            lastX = x;
            lastY = y;
          }

          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = setTimeout(function () {
            activeCards.forEach(function (c) {
              removeCard(c);
            });
          }, 320);
        }
      }
    }

    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave, { passive: true });
    section.addEventListener('touchmove', onTouchMove, { passive: true });

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          isIntersecting = entry.isIntersecting;
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(section);

    section._cthRefresh = refreshSources;

    section._cthCleanup = function () {
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      section.removeEventListener('touchmove', onTouchMove);
      observer.disconnect();

      if (idleTimer) clearTimeout(idleTimer);
      activeCards.forEach(function (card) {
        if (card._timer) clearTimeout(card._timer);
        if (card.parentNode === stage) {
          stage.removeChild(card);
        }
      });
      activeCards = [];
      section.dataset.cthInit = 'false';
    };
  }

  function loadAllCursorTrailHeroes() {
    document.querySelectorAll('.cth-section').forEach(initCursorTrailHero);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllCursorTrailHeroes);
  } else {
    loadAllCursorTrailHeroes();
  }

  // Shopify Theme Editor Lifecycle Events: full coverage for block add/remove, reorder, setting changes
  const themeEditorEvents = [
    'shopify:section:load',
    'shopify:section:select',
    'shopify:section:deselect',
    'shopify:section:reorder',
    'shopify:block:select',
    'shopify:block:deselect'
  ];

  themeEditorEvents.forEach(function (evtName) {
    document.addEventListener(evtName, function (e) {
      if (e.target) {
        const el = e.target.querySelector ? (e.target.querySelector('.cth-section') || (e.target.classList.contains('cth-section') ? e.target : null)) : null;
        if (el) {
          if (el._cthCleanup) el._cthCleanup();
          initCursorTrailHero(el);
        } else {
          loadAllCursorTrailHeroes();
        }
      }
    });
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const el = e.target.querySelector ? (e.target.querySelector('.cth-section') || (e.target.classList.contains('cth-section') ? e.target : null)) : null;
      if (el && el._cthCleanup) {
        el._cthCleanup();
      }
    }
  });
})();
