/**
 * Prime Section Hub - Ambient Category Accordion Controller
 * Handles interactive hover/click accordion state, ambient background cross-fade with
 * cinematic zoom-in / zoom-out transitions, and Shopify customizer lifecycle hooks.
 */

(function () {
  'use strict';

  function initAmbientCategoryAccordion(section) {
    if (!section || section.dataset.initialized === 'true') return;
    section.dataset.initialized = 'true';

    var items = section.querySelectorAll('.aca-item');
    var slides = section.querySelectorAll('.aca-bg-slide');
    var floatingCard = section.querySelector('.aca-floating-card');
    if (!items.length || !slides.length) return;

    var triggerMode = section.dataset.triggerMode || 'hover';
    var isAutoplay = section.dataset.autoplay === 'true';
    var autoplayInterval = parseInt(section.dataset.interval, 10) || 5000;

    var currentIndex = 0;
    var autoplayTimer = null;
    var hoverDebounceTimer = null;
    var slideCleanTimer = null;
    var isDestroyed = false;

    // Activate specific category and cross-fade background with zoom-in / zoom-out
    function setActiveCategory(index) {
      if (index < 0 || index >= items.length || isDestroyed) return;
      if (index === currentIndex && items[index].classList.contains('aca-item--active')) return;
      currentIndex = index;

      // Update Accordion Items
      items.forEach(function (item, idx) {
        var trigger = item.querySelector('.aca-item-trigger');
        if (idx === index) {
          item.classList.add('aca-item--active');
          if (trigger) {
            trigger.setAttribute('aria-expanded', 'true');
            trigger.setAttribute('aria-selected', 'true');
          }
        } else {
          item.classList.remove('aca-item--active');
          if (trigger) {
            trigger.setAttribute('aria-expanded', 'false');
            trigger.setAttribute('aria-selected', 'false');
          }
        }
      });

      // Update Background Slides with Leaving State for Zoom-In / Zoom-Out Animation
      slides.forEach(function (slide, idx) {
        if (idx === index) {
          slide.classList.remove('aca-bg-slide--leaving');
          void slide.offsetWidth;
          slide.classList.add('aca-bg-slide--active');
        } else if (slide.classList.contains('aca-bg-slide--active')) {
          slide.classList.remove('aca-bg-slide--active');
          void slide.offsetWidth;
          slide.classList.add('aca-bg-slide--leaving');
        } else {
          slide.classList.remove('aca-bg-slide--active');
          slide.classList.remove('aca-bg-slide--leaving');
        }
      });

      if (slideCleanTimer) clearTimeout(slideCleanTimer);
      slideCleanTimer = setTimeout(function () {
        if (isDestroyed) return;
        slides.forEach(function (slide, idx) {
          if (idx !== currentIndex) {
            slide.classList.remove('aca-bg-slide--leaving');
          }
        });
      }, 950);
    }

    // Attach Event Listeners to Items
    items.forEach(function (item, idx) {
      var trigger = item.querySelector('.aca-item-trigger');
      if (!trigger) return;

      // Click / Tap Handler (Always active on mobile & desktop)
      trigger.addEventListener('click', function (e) {
        e.preventDefault();
        pauseAutoplay();
        setActiveCategory(idx);
      });

      // Desktop Hover Handler
      if (triggerMode === 'hover') {
        item.addEventListener('mouseenter', function () {
          var isHoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
          if (!isHoverDevice) return;

          if (hoverDebounceTimer) clearTimeout(hoverDebounceTimer);
          hoverDebounceTimer = setTimeout(function () {
            pauseAutoplay();
            setActiveCategory(idx);
          }, 35);
        });
      }
    });

    // ─── Autoplay Rotation ──────────────────────────────────────────────────
    function startAutoplay() {
      if (!isAutoplay || autoplayTimer || items.length <= 1) return;
      autoplayTimer = setInterval(function () {
        if (isDestroyed) return;
        var nextIndex = (currentIndex + 1) % items.length;
        setActiveCategory(nextIndex);
      }, autoplayInterval);
    }

    function pauseAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = null;
      }
    }

    if (floatingCard && isAutoplay) {
      floatingCard.addEventListener('mouseenter', pauseAutoplay);
      floatingCard.addEventListener('mouseleave', startAutoplay);
      floatingCard.addEventListener('touchstart', pauseAutoplay, { passive: true });
    }

    if (isAutoplay) {
      startAutoplay();
    }

    // ─── Cleanup hook for Shopify section lifecycle ────────────────────────
    section._acaCleanup = function () {
      isDestroyed = true;
      pauseAutoplay();
      if (hoverDebounceTimer) clearTimeout(hoverDebounceTimer);
      if (slideCleanTimer) clearTimeout(slideCleanTimer);
      delete section.dataset.initialized;
    };
  }

  function initAll() {
    var sections = document.querySelectorAll('.aca-section');
    sections.forEach(function (sec) {
      initAmbientCategoryAccordion(sec);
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
    var sec = target.querySelector('.aca-section') || (target.classList && target.classList.contains('aca-section') ? target : null);
    if (sec) {
      if (sec._acaCleanup) sec._acaCleanup();
      initAmbientCategoryAccordion(sec);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    var target = e.target;
    var sec = target.querySelector('.aca-section') || (target.classList && target.classList.contains('aca-section') ? target : null);
    if (sec && sec._acaCleanup) {
      sec._acaCleanup();
    }
  });

  // When a merchant selects a block in the Theme Customizer sidebar, activate that category!
  document.addEventListener('shopify:block:select', function (e) {
    var target = e.target;
    if (!target) return;
    var item = target.classList && target.classList.contains('aca-item') ? target : target.closest('.aca-item');
    if (item && item.dataset.index) {
      var idx = parseInt(item.dataset.index, 10);
      var sec = item.closest('.aca-section');
      if (sec) {
        var items = sec.querySelectorAll('.aca-item');
        var slides = sec.querySelectorAll('.aca-bg-slide');
        items.forEach(function (it, i) {
          it.classList.toggle('aca-item--active', i === idx);
        });
        slides.forEach(function (sl, i) {
          if (i === idx) {
            sl.classList.remove('aca-bg-slide--leaving');
            void sl.offsetWidth;
            sl.classList.add('aca-bg-slide--active');
          } else if (sl.classList.contains('aca-bg-slide--active')) {
            sl.classList.remove('aca-bg-slide--active');
            void sl.offsetWidth;
            sl.classList.add('aca-bg-slide--leaving');
          } else {
            sl.classList.remove('aca-bg-slide--active');
            sl.classList.remove('aca-bg-slide--leaving');
          }
        });
      }
    }
  });

})();
