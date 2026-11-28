/*
  Prime Section Hub — Luxury Avatar Quote Slider
  Interactive avatar tab switching, autoplay timer, swipe & Theme Editor support.
*/
(function () {
  'use strict';

  function initAvatarQuoteSlider(sectionEl) {
    if (!sectionEl || sectionEl.dataset.laqsInit === 'true') return;
    sectionEl.dataset.laqsInit = 'true';

    var quoteSlides = sectionEl.querySelectorAll('.laqs-quote-slide');
    var avatarBtns = sectionEl.querySelectorAll('.laqs-avatar-btn');
    if (!quoteSlides.length || !avatarBtns.length) return;

    var currentIndex = 0;
    var timer = null;
    var autoplayEnabled = sectionEl.getAttribute('data-autoplay') === 'true';
    var autoplaySpeed = parseInt(sectionEl.getAttribute('data-speed'), 10) || 5000;

    function goToSlide(index) {
      if (index < 0) index = quoteSlides.length - 1;
      if (index >= quoteSlides.length) index = 0;
      currentIndex = index;

      quoteSlides.forEach(function (slide, i) {
        if (i === index) {
          slide.classList.add('is-active');
        } else {
          slide.classList.remove('is-active');
        }
      });

      avatarBtns.forEach(function (btn, i) {
        if (i === index) {
          btn.classList.add('is-active');
          btn.setAttribute('aria-selected', 'true');
        } else {
          btn.classList.remove('is-active');
          btn.setAttribute('aria-selected', 'false');
        }
      });
    }

    // Avatar button click events
    avatarBtns.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        goToSlide(i);
        resetTimer();
      });
    });

    // Autoplay handling
    function startTimer() {
      if (!autoplayEnabled || quoteSlides.length <= 1) return;
      stopTimer();
      timer = setInterval(function () {
        goToSlide(currentIndex + 1);
      }, autoplaySpeed);
    }

    function stopTimer() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function resetTimer() {
      stopTimer();
      startTimer();
    }

    sectionEl.addEventListener('mouseenter', stopTimer);
    sectionEl.addEventListener('mouseleave', startTimer);

    // Mobile Swipe Handling
    var touchStartX = 0;
    var touchEndX = 0;
    sectionEl.addEventListener('touchstart', function (e) {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    sectionEl.addEventListener('touchend', function (e) {
      touchEndX = e.changedTouches[0].screenX;
      var diff = touchEndX - touchStartX;
      if (Math.abs(diff) > 45) {
        if (diff < 0) {
          goToSlide(currentIndex + 1);
        } else {
          goToSlide(currentIndex - 1);
        }
        resetTimer();
      }
    }, { passive: true });

    startTimer();

    sectionEl._cleanup = function () {
      stopTimer();
      delete sectionEl.dataset.laqsInit;
    };
  }

  function initAll() {
    document.querySelectorAll('.laqs-section').forEach(initAvatarQuoteSlider);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Editor Live Support
  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:section:unload', function () {
    document.querySelectorAll('.laqs-section').forEach(function (el) {
      if (el._cleanup) el._cleanup();
    });
  });
  document.addEventListener('shopify:block:select', function (e) {
    var blockId = e.detail && e.detail.blockId;
    if (blockId) {
      var targetBtn = document.querySelector('[data-block-id="' + blockId + '"]');
      if (targetBtn) {
        targetBtn.click();
      }
    }
  });
})();
