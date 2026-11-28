/**
 * Bouncing Image Hero — Kinetic Gravitational Bouncing Engine
 * Pure scoped implementation:
 * - Edge-to-edge full width interaction without artificial dead zones
 * - Clean px card scaling across all desktop & mobile screen sizes
 * - Natural gravitational freefall & high-arc hang-time bounce physics
 * - Container-isolated overflow containment (zero horizontal scrollbars)
 * - Shopify Theme Editor lifecycle awareness
 */
(function () {
  'use strict';

  let gsapLoadPromise = null;

  function loadGsap() {
    if (typeof window.gsap !== 'undefined') {
      return Promise.resolve(window.gsap);
    }
    if (gsapLoadPromise) {
      return gsapLoadPromise;
    }
    gsapLoadPromise = new Promise(function (resolve, reject) {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js';
      script.async = true;
      script.onload = function () {
        if (typeof window.gsap !== 'undefined') {
          resolve(window.gsap);
        } else {
          reject(new Error('GSAP failed to load'));
        }
      };
      script.onerror = function () {
        reject(new Error('Network error loading GSAP'));
      };
      document.head.appendChild(script);
    });
    return gsapLoadPromise;
  }

  const FALLBACK_PALETTES = [
    { bg: 'linear-gradient(135deg, #FF5513 0%, #E03E00 100%)', text: '#FFFFFF', tag: 'COLLECTION' },
    { bg: 'linear-gradient(135deg, #232428 0%, #151618 100%)', text: '#FFFFFF', tag: 'NEW DROP' },
    { bg: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)', text: '#60A5FA', tag: 'FEATURED' },
    { bg: 'linear-gradient(135deg, #2D1B36 0%, #170E1C 100%)', text: '#F472B6', tag: 'EDITORIAL' },
    { bg: 'linear-gradient(135deg, #1C2E24 0%, #0B1711 100%)', text: '#34D399', tag: 'EDITION' },
    { bg: 'linear-gradient(135deg, #362817 0%, #1A130A 100%)', text: '#FBBF24', tag: 'PREVIEW' }
  ];

  function initBouncingImageHero(section) {
    if (!section) return;

    if (section._bihCleanup) {
      section._bihCleanup();
    }
    section.dataset.bihInit = 'true';

    const stage = section.querySelector('.bih-stage');
    if (!stage) return;

    let poolImages = [];
    function refreshMediaPool() {
      poolImages = [];
      section.querySelectorAll('.bih-pool-item').forEach(function (img) {
        const src = img.getAttribute('src');
        if (src) poolImages.push(src);
      });
    }
    refreshMediaPool();

    let imageIndex = 0;
    let fallbackIndex = 0;
    let isIntersecting = true;
    const activeCards = [];
    let cardZIndex = 10;
    let lastSpawnTime = 0;
    let lastX = -9999;
    let lastY = -9999;

    const isMobile = window.innerWidth <= 768;
    const isThemeEditor = Boolean(window.Shopify && window.Shopify.designMode);

    // Viewport Visibility Observer
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          isIntersecting = entry.isIntersecting;
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(section);

    function createMedia(x, y, deltaX, deltaY) {
      if (!isIntersecting && !isThemeEditor) return;
      const gsap = window.gsap;
      if (!gsap) return;

      const rect = section.getBoundingClientRect();
      const H = rect.height;
      const W = rect.width;

      if (y > H - 30) return;

      // Read live dynamic attributes
      const maxCardsSetting = isMobile ? 3 : Math.min(5, Math.max(3, parseInt(section.getAttribute('data-max-cards'), 10) || 4));
      const fallSpeedStyle = section.getAttribute('data-fall-speed') || 'balanced';
      const bounceIntensityVal = parseFloat(section.getAttribute('data-bounce-intensity')) || 18;

      let speedFactor = 1.0;
      if (fallSpeedStyle === 'floaty') speedFactor = 1.15;
      else if (fallSpeedStyle === 'snappy') speedFactor = 0.85;

      const bounceFactor = bounceIntensityVal / 18;

      // Strict card cap: immediately fade out and remove oldest card so screen NEVER clutters
      while (activeCards.length >= maxCardsSetting) {
        const oldest = activeCards.shift();
        if (oldest && oldest.el) {
          if (oldest.tl) oldest.tl.kill();
          gsap.to(oldest.el, {
            opacity: 0,
            scale: 0.65,
            duration: 0.18,
            ease: 'power2.in',
            onComplete: function () {
              if (oldest.el.parentNode === stage) {
                stage.removeChild(oldest.el);
              }
            },
          });
        }
      }

      let cardEl;
      if (poolImages.length > 0) {
        cardEl = document.createElement('img');
        cardEl.className = 'bih-bouncing-card';
        cardEl.src = poolImages[imageIndex % poolImages.length];
        cardEl.alt = 'Bouncing Showcase';
        imageIndex++;
      } else {
        const palette = FALLBACK_PALETTES[fallbackIndex % FALLBACK_PALETTES.length];
        fallbackIndex++;
        cardEl = document.createElement('div');
        cardEl.className = 'bih-bouncing-card bih-bouncing-card--placeholder';
        cardEl.style.background = palette.bg;
        cardEl.innerHTML = `
          <div class="bih-placeholder-inner">
            <span class="bih-placeholder-tag" style="color: ${palette.text}">${palette.tag}</span>
            <svg class="bih-placeholder-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${palette.text}" stroke-width="1.8">
              <rect x="3" y="3" width="18" height="18" rx="4"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <path d="m21 15-5-5L5 21"></path>
            </svg>
          </div>
        `;
      }

      cardZIndex++;
      cardEl.style.zIndex = cardZIndex;
      stage.appendChild(cardEl);

      const rawWidth = cardEl.offsetWidth;
      const cardWidth = (rawWidth && rawWidth >= 100) ? rawWidth : (isMobile ? 140 : 230);
      const rawHeight = cardEl.offsetHeight;
      const cardHeight = (rawHeight && rawHeight >= 100) ? rawHeight : cardWidth;

      cardEl.style.width = cardWidth + 'px';
      cardEl.style.height = cardHeight + 'px';

      const floorY = H - cardHeight - 12;
      const fallDist = Math.max(60, floorY - y);

      // Controlled horizontal drift
      const clampedDeltaX = Math.max(-22, Math.min(22, deltaX));

      // Crisp, realistic physics timings (Total ~1.3s lifespan)
      const fallDuration = Math.max(0.36, Math.min(0.55, (fallDist / (isMobile ? 400 : 550)) * 0.6)) * speedFactor;
      const bounceHeight = Math.min(H * 0.32, Math.max(50, fallDist * 0.36)) * bounceFactor;
      const bounceDuration = 0.34 * speedFactor;
      const exitDuration = 0.35 * speedFactor;

      const initialSpin = (Math.random() - 0.5) * 14;
      const bounceSpin = initialSpin + (clampedDeltaX >= 0 ? 1 : -1) * (8 + Math.random() * 10);
      const exitSpin = bounceSpin + (clampedDeltaX >= 0 ? 1 : -1) * (10 + Math.random() * 10);

      // Keep card safely inside horizontal viewport bounds
      const spawnX = Math.max(16, Math.min(W - cardWidth - 16, x - cardWidth / 2));
      const spawnY = Math.max(10, Math.min(H - cardHeight - 20, y - cardHeight / 2));

      const fallTargetX = Math.max(8, Math.min(W - cardWidth - 8, spawnX + clampedDeltaX * 1.2));
      const bounceTargetX = Math.max(8, Math.min(W - cardWidth - 8, fallTargetX + clampedDeltaX * 0.8));
      const exitTargetX = bounceTargetX + clampedDeltaX * 0.6;

      const cardRecord = { el: cardEl, tl: null };
      activeCards.push(cardRecord);

      const tl = gsap.timeline({
        onComplete: function () {
          if (cardEl.parentNode === stage) {
            stage.removeChild(cardEl);
          }
          const cIdx = activeCards.indexOf(cardRecord);
          if (cIdx !== -1) activeCards.splice(cIdx, 1);
          tl.kill();
        },
      });
      cardRecord.tl = tl;

      // 1. Crisp Pop-In at Cursor (0.16s)
      tl.fromTo(
        cardEl,
        {
          x: spawnX,
          y: spawnY,
          scale: 0.68,
          rotation: initialSpin,
          opacity: 0,
        },
        {
          scale: 1,
          opacity: 1,
          ease: 'back.out(1.8)',
          duration: 0.16,
        }
      );

      // 2. Gravitational Freefall to Floor (0.4s)
      tl.to(
        cardEl,
        {
          y: floorY,
          x: fallTargetX,
          rotation: initialSpin * 0.4,
          ease: 'power2.in',
          duration: fallDuration,
        },
        '-=0.04'
      );

      // 3. Kinetic Squash on Impact (0.05s)
      tl.to(cardEl, {
        scaleY: 0.86,
        scaleX: 1.12,
        duration: 0.05,
        ease: 'power1.out',
      });

      // 4. High-Arc Rebound Bounce (0.34s)
      tl.to(cardEl, {
        y: floorY - bounceHeight,
        x: bounceTargetX,
        scaleY: 1.02,
        scaleX: 0.98,
        rotation: bounceSpin,
        ease: 'power2.out',
        duration: bounceDuration,
      });

      // 5. Plunge Through Floor & Clean Exit (0.35s)
      tl.to(cardEl, {
        y: H + cardHeight + 30,
        x: exitTargetX,
        scale: 0.9,
        rotation: exitSpin,
        opacity: 0,
        ease: 'power2.in',
        duration: exitDuration,
      });
    }

    function handlePointer(clientX, clientY) {
      const now = performance.now();
      const rect = section.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      // Must be within vertical bounds of the section
      if (y < 0 || y > rect.height || x < 0 || x > rect.width) {
        lastX = -9999;
        lastY = -9999;
        return;
      }

      if (lastX === -9999) {
        lastX = x;
        lastY = y;
        lastSpawnTime = now;
        createMedia(x, y, 0, 8);
        return;
      }

      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);

      // Generous spacing: cards spawn cleanly with breathing room
      const SPAWN_DISTANCE = isMobile ? 85 : 125;
      const MIN_INTERVAL = 180; // ms: prevent card dumping

      if (dist >= SPAWN_DISTANCE && (now - lastSpawnTime >= MIN_INTERVAL)) {
        createMedia(x, y, dx, dy);
        lastX = x;
        lastY = y;
        lastSpawnTime = now;
      }
    }

    function onPointerMove(e) {
      handlePointer(e.clientX, e.clientY);
    }

    function onTouchMove(e) {
      if (!e.touches || !e.touches[0]) return;
      handlePointer(e.touches[0].clientX, e.touches[0].clientY);
    }

    function onPointerLeave() {
      lastX = -9999;
      lastY = -9999;
    }

    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('touchmove', onTouchMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave, { passive: true });

    // Also listen on parent shopify-section wrapper if present
    const outerSection = section.closest('.shopify-section') || section.parentElement;
    if (outerSection && outerSection !== section) {
      outerSection.addEventListener('pointermove', onPointerMove, { passive: true });
      outerSection.addEventListener('pointerleave', onPointerLeave, { passive: true });
    }

    section._bihRefresh = refreshMediaPool;

    section._bihCleanup = function () {
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('touchmove', onTouchMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      if (outerSection && outerSection !== section) {
        outerSection.removeEventListener('pointermove', onPointerMove);
        outerSection.removeEventListener('pointerleave', onPointerLeave);
      }
      observer.disconnect();

      activeCards.forEach(function (c) {
        if (c.tl && c.tl.kill) c.tl.kill();
      });
      activeCards.length = 0;

      while (stage.firstChild) {
        stage.removeChild(stage.firstChild);
      }
      section.dataset.bihInit = 'false';
    };
  }

  function initAll() {
    loadGsap()
      .then(function () {
        document.querySelectorAll('.bih-section').forEach(initBouncingImageHero);
      })
      .catch(function (err) {
        console.warn('[Bouncing Image Hero] GSAP initialization note:', err.message);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Editor Lifecycle Events
  const themeEditorEvents = [
    'shopify:section:load',
    'shopify:section:select',
    'shopify:section:deselect',
    'shopify:section:reorder',
    'shopify:block:select',
    'shopify:block:deselect',
  ];

  themeEditorEvents.forEach(function (evtName) {
    document.addEventListener(evtName, function (e) {
      if (e.target) {
        const el = e.target.querySelector
          ? e.target.querySelector('.bih-section') ||
            (e.target.classList.contains('bih-section') ? e.target : null)
          : null;
        if (el) {
          if (el._bihCleanup) el._bihCleanup();
          loadGsap().then(function () {
            initBouncingImageHero(el);
          });
        } else {
          initAll();
        }
      }
    });
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const el = e.target.querySelector
        ? e.target.querySelector('.bih-section') ||
          (e.target.classList.contains('bih-section') ? e.target : null)
        : null;
      if (el && el._bihCleanup) {
        el._bihCleanup();
      }
    }
  });
})();
