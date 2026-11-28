/* -----------------------------------------------------------------------------
   Luxury Hero Slider JavaScript — Prime Section Hub
   Standalone, Scoped Slider Engine with Dynamic Progress Bar & Video Controls
----------------------------------------------------------------------------- */

(function () {
  'use strict';

  function loadSwiperLibrary(callback) {
    if (window.Swiper) {
      callback();
      return;
    }

    if (!document.querySelector('#ash-swiper-css')) {
      const link = document.createElement('link');
      link.id = 'ash-swiper-css';
      link.rel = 'stylesheet';
      link.href = 'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css';
      document.head.appendChild(link);
    }

    if (!document.querySelector('#ash-swiper-js')) {
      const script = document.createElement('script');
      script.id = 'ash-swiper-js';
      script.src = 'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js';
      script.onload = () => callback();
      document.head.appendChild(script);
    } else {
      const existingScript = document.querySelector('#ash-swiper-js');
      existingScript.addEventListener('load', () => callback());
    }
  }

  function initSlideshow(sectionRoot) {
    if (!sectionRoot || sectionRoot.dataset.initialized === 'true') return;
    sectionRoot.dataset.initialized = 'true';

    const sliderEl = sectionRoot.querySelector('.ash-slideshow__slider');
    const settingsEl = sectionRoot.querySelector('.ash-slideshow-settings-json');
    if (!sliderEl) return;

    let settings = {};
    if (settingsEl) {
      try {
        settings = JSON.parse(settingsEl.textContent.trim());
      } catch (e) {
        settings = {};
      }
    }

    loadSwiperLibrary(() => {
      const slides = sectionRoot.querySelectorAll('.ash-slideshow__slide');
      if (slides.length <= 1) {
        if (slides.length === 1) slides[0].classList.add('swiper-slide-active');
        return;
      }

      const prevBtn = sectionRoot.querySelector('.ash-slideshow__arrow--prev');
      const nextBtn = sectionRoot.querySelector('.ash-slideshow__arrow--next');
      const paginationEl = sectionRoot.querySelector('.ash-slideshow__pagination');
      const progressFill = sectionRoot.querySelector('.ash-slideshow__progressbar-fill');
      const progressFirstLabel = sectionRoot.querySelector('.ash-slideshow__progress-label--first');

      const effect = settings.effect || 'creative';
      const animSpeed = parseInt(settings.speed, 10) || 600;
      const enableAutoplay = !!settings.autoplay;
      const autoplayDelay = settings.autoplay?.delay ? parseInt(settings.autoplay.delay, 10) : 5000;
      const loop = settings.loop !== false;
      const slidesPerView = settings.breakpoints?.['768']?.slidesPerView || 1;

      const swiperConfig = {
        slidesPerView: 1,
        loop: loop,
        speed: animSpeed,
        parallax: !!settings.parallax,
        effect: effect,
        autoplay: false,
        allowTouchMove: true,
        simulateTouch: false,
        grabCursor: false,
        creativeEffect: effect === 'creative' ? {
          prev: { shadow: true, translate: ['-20%', 0, -1] },
          next: { translate: ['100%', 0, 0] }
        } : undefined,
        fadeEffect: effect === 'fade' ? { crossFade: true } : undefined,
        breakpoints: {
          768: {
            slidesPerView: slidesPerView
          }
        }
      };

      if (paginationEl) {
        swiperConfig.pagination = {
          el: paginationEl,
          clickable: true
        };
      }

      function updateUIColors() {
        if (!swiper || swiper.destroyed) return;
        const realIdx = swiper.realIndex !== undefined ? swiper.realIndex : 0;
        const currentSlide = slides[realIdx];
        const isLight = currentSlide && currentSlide.dataset.blockType === 'three_col';
        if (isLight) {
          sectionRoot.classList.add('ash-slideshow--light-active');
          sectionRoot.classList.remove('ash-slideshow--dark-active');
        } else {
          sectionRoot.classList.add('ash-slideshow--dark-active');
          sectionRoot.classList.remove('ash-slideshow--light-active');
        }

        if (progressFirstLabel) {
          const num = realIdx + 1;
          progressFirstLabel.textContent = num < 10 ? '0' + num : String(num);
        }
      }

      function updateVideos() {
        if (!swiper || swiper.destroyed) return;
        const allVideos = sectionRoot.querySelectorAll('video');
        const realIdx = swiper.realIndex !== undefined ? swiper.realIndex : 0;
        const currentSlide = slides[realIdx];
        const isVideoSlide = currentSlide && currentSlide.dataset.blockType === 'html_video';

        if (!isVideoSlide) {
          allVideos.forEach(v => {
            try { v.pause(); } catch (e) {}
          });
          return;
        }

        // Active slide in viewport (handles both original and loop clones)
        const activeSlideEl = swiper.slides[swiper.activeIndex];
        const activeVideos = activeSlideEl ? activeSlideEl.querySelectorAll('video') : [];

        allVideos.forEach(v => {
          let isActive = false;
          activeVideos.forEach(av => { if (av === v) isActive = true; });
          if (!isActive) {
            try { v.pause(); } catch (e) {}
          }
        });

        activeVideos.forEach(v => {
          v.muted = true;
          v.defaultMuted = true;
          v.playsInline = true;
          v.setAttribute('muted', '');
          v.setAttribute('playsinline', '');
          v.setAttribute('autoplay', '');
          v.setAttribute('loop', '');
          if (v.readyState === 0) {
            try { v.load(); } catch (e) {}
          }
          const playVideo = () => {
            const p = v.play();
            if (p !== undefined) {
              p.catch(() => {
                setTimeout(() => { v.play().catch(() => {}); }, 150);
              });
            }
          };
          if (v.paused) {
            playVideo();
          }
        });
      }

      const swiper = new window.Swiper(sliderEl, swiperConfig);
      sectionRoot._ashSwiper = swiper;

      // Bulletproof RequestAnimationFrame Autoplay & Progress Bar Engine
      let isHoverPaused = false;
      let isDocumentHidden = false;
      let isAnimating = false;
      let elapsed = 0;
      let lastTimestamp = null;
      let rafId = null;

      function resetProgress() {
        elapsed = 0;
        if (progressFill) {
          progressFill.style.width = '0%';
        }
      }

      function tick(timestamp) {
        if (!lastTimestamp) lastTimestamp = timestamp;
        const delta = timestamp - lastTimestamp;
        lastTimestamp = timestamp;

        if (enableAutoplay && !isHoverPaused && !isDocumentHidden && !isAnimating && !swiper.destroyed) {
          elapsed += delta;
          if (elapsed >= autoplayDelay) {
            elapsed = 0;
            if (progressFill) progressFill.style.width = '100%';
            swiper.slideNext();
          } else {
            const pct = Math.min(100, Math.max(0, (elapsed / autoplayDelay) * 100));
            if (progressFill) progressFill.style.width = pct + '%';
          }
        }

        rafId = requestAnimationFrame(tick);
      }

      if (enableAutoplay) {
        rafId = requestAnimationFrame(tick);
      } else if (progressFill && slides.length > 0) {
        const updateStepBar = () => {
          const pct = ((swiper.realIndex + 1) / slides.length) * 100;
          progressFill.style.width = pct + '%';
        };
        updateStepBar();
        swiper.on('slideChange', updateStepBar);
      }

      // Transition Events
      swiper.on('slideChangeTransitionStart', () => {
        isAnimating = true;
        resetProgress();
        updateUIColors();
        updateVideos();
      });

      swiper.on('slideChangeTransitionEnd', () => {
        isAnimating = false;
        lastTimestamp = performance.now();
        updateUIColors();
        updateVideos();
      });

      // Hover on navigation arrows pauses the progress bar
      function onArrowEnter() {
        isHoverPaused = true;
      }

      function onArrowLeave() {
        isHoverPaused = false;
        lastTimestamp = performance.now();
      }

      // Direct Arrow Navigation Click & Hover Handlers
      if (prevBtn) {
        prevBtn.addEventListener('mouseenter', onArrowEnter);
        prevBtn.addEventListener('mouseleave', onArrowLeave);
        prevBtn.addEventListener('click', (e) => {
          e.preventDefault();
          resetProgress();
          swiper.slidePrev();
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('mouseenter', onArrowEnter);
        nextBtn.addEventListener('mouseleave', onArrowLeave);
        nextBtn.addEventListener('click', (e) => {
          e.preventDefault();
          resetProgress();
          swiper.slideNext();
        });
      }

      // Handle Tab Visibility (pauses when merchant switches tabs, resumes when returning)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          isDocumentHidden = true;
        } else {
          isDocumentHidden = false;
          lastTimestamp = performance.now();
        }
      });

      // Section unload cleanup
      document.addEventListener('shopify:section:unload', (e) => {
        if (e.target && e.target.contains(sectionRoot)) {
          if (rafId) cancelAnimationFrame(rafId);
          if (swiper && !swiper.destroyed) swiper.destroy(true, true);
        }
      });

      // Initialize UI contrast and videos on start
      updateUIColors();
      updateVideos();

      // Awwwards-grade Magnetic Button Physics
      const circleBtns = sectionRoot.querySelectorAll('.ash-slideshow__btn--circle');
      circleBtns.forEach(btn => {
        let bounds = null;
        function onMouseMove(e) {
          if (!bounds) bounds = btn.getBoundingClientRect();
          const relX = e.clientX - (bounds.left + bounds.width / 2);
          const relY = e.clientY - (bounds.top + bounds.height / 2);
          btn.style.transform = `translate3d(${relX * 0.28}px, ${relY * 0.28}px, 0)`;
        }
        function onMouseEnter() {
          bounds = btn.getBoundingClientRect();
          btn.style.transition = 'transform 0.12s ease-out, border-color 0.4s ease, box-shadow 0.4s ease';
        }
        function onMouseLeave() {
          btn.style.transition = 'transform 0.55s cubic-bezier(0.19, 1, 0.22, 1), border-color 0.4s ease, box-shadow 0.4s ease';
          btn.style.transform = 'translate3d(0, 0, 0)';
          bounds = null;
        }
        btn.addEventListener('mouseenter', onMouseEnter);
        btn.addEventListener('mousemove', onMouseMove);
        btn.addEventListener('mouseleave', onMouseLeave);
      });

      // Cleanup on Shopify Theme Editor Section Unload
      document.addEventListener('shopify:section:unload', (e) => {
        if (e.detail && e.detail.sectionId === sectionRoot.dataset.sectionId) {
          if (sectionRoot._ashSwiper && typeof sectionRoot._ashSwiper.destroy === 'function') {
            sectionRoot._ashSwiper.destroy(true, true);
          }
          sectionRoot.dataset.initialized = 'false';
        }
      });
    });
  }

  function initAll() {
    document.querySelectorAll('.ash-slideshow-root').forEach(initSlideshow);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', (e) => {
    const el = document.getElementById(`ash-slideshow-${e.detail.sectionId}`);
    if (el) initSlideshow(el);
  });
})();
