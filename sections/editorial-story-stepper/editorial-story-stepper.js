/**
 * Editorial Story Stepper — Cinematic Scroll Physics & Reveal Engine
 * Features:
 * 1. Fixed Editorial Hero Title in background
 * 2. Centered Card rises from bottom as user scrolls
 * 3. Card expands smoothly to 100vw x 100vh covering the hero title
 * 4. Subsequent slides slide horizontally from right to left with parallax
 * 5. Dynamic active subtitle step highlighting and interactive diamond bullets
 */
(function () {
  'use strict';

  function initEditorialStoryStepper(section) {
    if (!section || section.dataset.essInit === 'true') return;
    section.dataset.essInit = 'true';

    const track = section.querySelector('.ess-track');
    const stickyScreen = section.querySelector('.ess-sticky-screen');
    const titleContainer = section.querySelector('.ess-title-container');
    const slideExpand = section.querySelector('.ess-slide-item--expand');
    const wipeSlides = Array.from(section.querySelectorAll('.ess-slide-item--wipe'));
    const bottomBar = section.querySelector('.ess-bottom-bar');
    const captionPhrases = Array.from(section.querySelectorAll('.ess-caption-phrase'));
    const bulletsNav = section.querySelector('.ess-bullets-nav');
    const bullets = Array.from(section.querySelectorAll('.ess-bullet-dot'));

    if (!track || !stickyScreen) return;

    const totalSlides = (slideExpand ? 1 : 0) + wipeSlides.length;
    if (totalSlides === 0) return;

    const pacing = track.getAttribute('data-pacing') || 'normal';
    let lerpFactor = 0.14;
    if (pacing === 'slow') lerpFactor = 0.09;
    if (pacing === 'fast') lerpFactor = 0.20;

    let targetProgress = 0;
    let currentProgress = 0;
    let animFrameId = null;
    let isRunning = false;
    let isIntersecting = true;    function updateElements() {
      const screenW = stickyScreen.clientWidth || window.innerWidth;
      const screenH = stickyScreen.clientHeight || window.innerHeight;

      // Maintain dynamic CSS properties for exact screen container match
      stickyScreen.style.setProperty('--ess-screen-w', screenW + 'px');
      stickyScreen.style.setProperty('--ess-screen-h', screenH + 'px');

      // ─── 1. SLIDE 0: RISE FROM BOTTOM & EXPAND TO FULL SCREEN ───
      if (slideExpand) {
        const startW = screenW <= 600 ? 170 : (screenW <= 900 ? 210 : 260);
        const startH = screenW <= 600 ? 240 : (screenW <= 900 ? 290 : 360);

        if (currentProgress < 0.03) {
          // Phase 1: Pure Hero Title — Slide 0 completely below screen
          slideExpand.style.opacity = '0';
          slideExpand.style.transform = 'translate(-50%, calc(-50% + 100vh))';
          slideExpand.style.width = startW + 'px';
          slideExpand.style.height = startH + 'px';
          slideExpand.style.borderRadius = '16px';
          if (titleContainer) titleContainer.style.opacity = '1';
        } else if (currentProgress >= 0.03 && currentProgress < 0.18) {
          // Phase 2: Card Rises up into viewport as small rectangle
          const sub = (currentProgress - 0.03) / 0.15;
          const subEase = sub * sub * (3 - 2 * sub);
          const yOffset = (1 - subEase) * 80;

          slideExpand.style.opacity = Math.min(1, sub * 3.5).toFixed(2);
          slideExpand.style.transform = 'translate(-50%, calc(-50% + ' + yOffset.toFixed(1) + 'vh))';
          slideExpand.style.width = startW + 'px';
          slideExpand.style.height = startH + 'px';
          slideExpand.style.borderRadius = '16px';
          if (titleContainer) titleContainer.style.opacity = '1';
        } else if (currentProgress >= 0.18 && currentProgress < 0.38) {
          // Phase 3: Card expands to 100vw x 100vh over the title
          const sub = (currentProgress - 0.18) / 0.20;
          const subEase = sub * sub * (3 - 2 * sub);
          const curW = startW + (screenW - startW) * subEase;
          const curH = startH + (screenH - startH) * subEase;
          const curRadius = 16 * (1 - subEase);

          slideExpand.style.opacity = '1';
          slideExpand.style.transform = 'translate(-50%, -50%)';
          slideExpand.style.width = curW.toFixed(1) + 'px';
          slideExpand.style.height = curH.toFixed(1) + 'px';
          slideExpand.style.borderRadius = curRadius.toFixed(1) + 'px';
          if (titleContainer) {
            titleContainer.style.opacity = Math.max(0, 1 - subEase * 1.5).toFixed(2);
          }
        } else {
          // Phase 4+: Full screen locked
          slideExpand.style.opacity = '1';
          slideExpand.style.transform = 'translate(-50%, -50%)';
          slideExpand.style.width = screenW + 'px';
          slideExpand.style.height = screenH + 'px';
          slideExpand.style.borderRadius = '0px';
          if (titleContainer) titleContainer.style.opacity = '0';
        }

        // Slide 0 Scrim Overlay
        const scrim = slideExpand.querySelector('.ess-slide-scrim');
        if (scrim) {
          const scrimOpacity = currentProgress > 0.22 ? Math.min(1, (currentProgress - 0.22) * 4.0) : 0;
          scrim.style.opacity = scrimOpacity.toFixed(2);
        }
      }

      // ─── 2. SUBSEQUENT SLIDES: HORIZONTAL SLIDE FROM RIGHT TO LEFT ───
      const isMobile = screenW <= 768;
      const wipeCount = wipeSlides.length;
      let activeIndex = 0;

      if (wipeCount > 0) {
        const wipeStartTotal = 0.38;
        const wipeEndTotal = 0.94;
        const wipeSpan = (wipeEndTotal - wipeStartTotal) / wipeCount;

        wipeSlides.forEach(function (slide, idx) {
          const slideStart = wipeStartTotal + idx * wipeSpan;
          const slideEnd = slideStart + wipeSpan;
          const inner = slide.querySelector('.ess-slide-media-wrap');

          if (currentProgress < slideStart) {
            // Concealed to the right
            slide.style.transform = 'translate3d(100%, 0, 0)';
            if (inner) {
              inner.style.transform = isMobile ? 'none' : 'translate3d(-15%, 0, 0)';
            }
          } else if (currentProgress >= slideEnd) {
            // Fully in place
            slide.style.transform = 'translate3d(0%, 0, 0)';
            if (inner) {
              inner.style.transform = 'none';
            }
          } else {
            // Sliding in from right to left
            const sub = (currentProgress - slideStart) / wipeSpan;
            const subEase = sub * sub * (3 - 2 * sub);
            const xPos = (1 - subEase) * 100;

            slide.style.transform = 'translate3d(' + xPos.toFixed(2) + '%, 0, 0)';
            if (inner) {
              if (isMobile) {
                inner.style.transform = 'none';
              } else {
                const parallaxX = -xPos * 0.12;
                inner.style.transform = 'translate3d(' + parallaxX.toFixed(2) + '%, 0, 0)';
              }
            }
          }
        });

        // Determine active step index
        if (currentProgress < wipeStartTotal) {
          activeIndex = 0;
        } else {
          const computed = 1 + Math.floor((currentProgress - wipeStartTotal) / wipeSpan);
          activeIndex = Math.min(totalSlides - 1, Math.max(0, computed));
        }
      }

      // ─── 3. BOTTOM CAPTION STEPPER HIGHLIGHTING ───
      captionPhrases.forEach(function (phrase, index) {
        if (index === activeIndex) {
          phrase.classList.add('ess-is-active');
        } else {
          phrase.classList.remove('ess-is-active');
        }
      });

      if (bottomBar) {
        if (currentProgress >= 0.22) {
          bottomBar.classList.add('ess-is-visible');
        } else {
          bottomBar.classList.remove('ess-is-visible');
        }
      }

      // ─── 4. DIAMOND BULLET NAVIGATION ───
      bullets.forEach(function (bullet, index) {
        if (index === activeIndex) {
          bullet.classList.add('ess-bullet--active');
          bullet.setAttribute('aria-selected', 'true');
        } else {
          bullet.classList.remove('ess-bullet--active');
          bullet.setAttribute('aria-selected', 'false');
        }
      });

      if (bulletsNav) {
        if (currentProgress >= 0.22) {
          bulletsNav.classList.add('ess-bullets--on-media');
        } else {
          bulletsNav.classList.remove('ess-bullets--on-media');
        }
      }
    }

    function renderLoop() {
      const diff = targetProgress - currentProgress;
      currentProgress += diff * lerpFactor;

      if (Math.abs(diff) < 0.0003) {
        currentProgress = targetProgress;
      }

      updateElements();

      if (Math.abs(targetProgress - currentProgress) > 0.0003) {
        animFrameId = window.requestAnimationFrame(renderLoop);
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
        animFrameId = window.requestAnimationFrame(renderLoop);
      }
    }

    // Interactive diamond bullet clicks
    bullets.forEach(function (bullet, index) {
      bullet.addEventListener('click', function () {
        const windowH = window.innerHeight || document.documentElement.clientHeight;
        const totalScrollable = track.offsetHeight - windowH;
        let targetNorm = 0.28;

        if (index > 0 && wipeSlides.length > 0) {
          const wipeSpan = (0.94 - 0.38) / wipeSlides.length;
          targetNorm = 0.38 + (index - 1 + 0.65) * wipeSpan;
        }

        const targetScrollTop = window.scrollY + track.getBoundingClientRect().top + (targetNorm * totalScrollable);
        window.scrollTo({
          top: targetScrollTop,
          behavior: 'smooth'
        });
      });
    });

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

    function onResize() {
      onScroll();
      updateElements();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    onScroll();
    renderLoop();

    section._essCleanup = function () {
      if (animFrameId) window.cancelAnimationFrame(animFrameId);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      section.dataset.essInit = 'false';
    };
  }

  function loadAllSections() {
    document.querySelectorAll('.ess-section').forEach(initEditorialStoryStepper);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const ess = e.target.querySelector('.ess-section') || (e.target.classList.contains('ess-section') ? e.target : null);
      if (ess) {
        if (ess._essCleanup) ess._essCleanup();
        initEditorialStoryStepper(ess);
      }
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const ess = e.target.querySelector('.ess-section') || (e.target.classList.contains('ess-section') ? e.target : null);
      if (ess && ess._essCleanup) {
        ess._essCleanup();
      }
    }
  });

  document.addEventListener('shopify:section:select', function (e) {
    if (e.target) {
      const ess = e.target.querySelector('.ess-section') || (e.target.classList.contains('ess-section') ? e.target : null);
      if (ess) {
        if (ess._essCleanup) ess._essCleanup();
        initEditorialStoryStepper(ess);
      }
    }
  });
})();
