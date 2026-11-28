/*
  Prime Section Hub — Luxury Animated Announcement Bar
  Handles Marquee infinite duplication, Smooth Slide Carousel, Live Countdown Timer, 1-Click Copy Coupon & Dismiss.
*/
(function () {
  'use strict';

  function initAnnouncementBar(sectionEl) {
    if (!sectionEl || sectionEl.dataset.laabInit === 'true') return;
    sectionEl.dataset.laabInit = 'true';

    var sectionId = sectionEl.dataset.sectionId;

    // Check if dismissed in this session
    if (sessionStorage.getItem('laab_dismissed_' + sectionId) === 'true') {
      sectionEl.classList.add('laab--hidden');
      return;
    }

    // Dismiss Button Handler
    var closeBtn = sectionEl.querySelector('.laab-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        sectionEl.classList.add('laab--hidden');
        sessionStorage.setItem('laab_dismissed_' + sectionId, 'true');
      });
    }

    // 1-Click Copy Coupon Code Pill Handler
    var copyPills = sectionEl.querySelectorAll('.laab-copy-pill');
    copyPills.forEach(function (pill) {
      pill.addEventListener('click', function (e) {
        e.preventDefault();
        var code = pill.dataset.code || pill.innerText.trim();
        if (!code) return;

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () {
            showCopiedFeedback(pill, code);
          }).catch(function () {
            fallbackCopy(code, pill);
          });
        } else {
          fallbackCopy(code, pill);
        }
      });
    });

    function showCopiedFeedback(pill, code) {
      var originalHtml = pill.innerHTML;
      pill.innerHTML = '<span>COPIED! ✓</span>';

      setTimeout(function () {
        pill.innerHTML = originalHtml;
      }, 2000);
    }

    function fallbackCopy(text, pill) {
      var textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        showCopiedFeedback(pill, text);
      } catch (err) {}
      document.body.removeChild(textArea);
    }

    // Mode 1: Marquee Infinite Duplication
    var marqueeTrack = sectionEl.querySelector('.laab-marquee-track');
    if (marqueeTrack) {
      var items = marqueeTrack.innerHTML;
      // Duplicate 4 times to ensure seamless infinite looping without gaps
      marqueeTrack.innerHTML = items + items + items + items;
    }

    // Mode 2: Smooth Slide-Up Carousel
    var sliderTrack = sectionEl.querySelector('.laab-slider-track');
    if (sliderTrack) {
      var slides = sectionEl.querySelectorAll('.laab-slide');
      var prevBtn = sectionEl.querySelector('.laab-slider-btn--prev');
      var nextBtn = sectionEl.querySelector('.laab-slider-btn--next');
      var currentIndex = 0;
      var intervalTime = parseInt(sectionEl.dataset.sliderInterval || '4', 10) * 1000;
      var timer = null;

      function showSlide(nextIndex) {
        if (currentIndex === nextIndex) return;

        var currentSlide = slides[currentIndex];
        var nextSlide = slides[nextIndex];

        // Clean any residual classes
        slides.forEach(function (s, i) {
          if (i !== currentIndex && i !== nextIndex) {
            s.classList.remove('is-active', 'is-leaving');
          }
        });

        if (currentSlide) {
          currentSlide.classList.remove('is-active');
          currentSlide.classList.add('is-leaving');
        }

        if (nextSlide) {
          nextSlide.classList.remove('is-leaving');
          nextSlide.classList.add('is-active');
        }

        currentIndex = nextIndex;
      }

      function nextSlide() {
        var next = (currentIndex + 1) % slides.length;
        showSlide(next);
      }

      function prevSlide() {
        var prev = (currentIndex - 1 + slides.length) % slides.length;
        showSlide(prev);
      }

      if (slides.length > 1) {
        if (nextBtn) {
          nextBtn.addEventListener('click', function () {
            nextSlide();
            resetAutoPlay();
          });
        }
        if (prevBtn) {
          prevBtn.addEventListener('click', function () {
            prevSlide();
            resetAutoPlay();
          });
        }

        function startAutoPlay() {
          if (intervalTime > 0) {
            timer = setInterval(nextSlide, intervalTime);
          }
        }

        function resetAutoPlay() {
          clearInterval(timer);
          startAutoPlay();
        }

        startAutoPlay();

        sliderTrack.addEventListener('mouseenter', function () {
          clearInterval(timer);
        });

        sliderTrack.addEventListener('mouseleave', function () {
          startAutoPlay();
        });
      }
    }

    // Mode 3: Live Countdown Timer
    var timerBox = sectionEl.querySelector('.laab-timer-digits');
    if (timerBox) {
      var targetDateStr = sectionEl.dataset.countdownEnd;
      var targetDate;

      if (targetDateStr) {
        targetDate = new Date(targetDateStr).getTime();
      }

      // If no valid target date or expired, default to rolling 24-hour flash timer
      if (!targetDate || isNaN(targetDate) || targetDate <= Date.now()) {
        var savedEnd = localStorage.getItem('laab_rolling_timer_' + sectionId);
        if (savedEnd && parseInt(savedEnd, 10) > Date.now()) {
          targetDate = parseInt(savedEnd, 10);
        } else {
          targetDate = Date.now() + 86400000; // 24 hours from now
          localStorage.setItem('laab_rolling_timer_' + sectionId, targetDate.toString());
        }
      }

      function updateCountdown() {
        var now = Date.now();
        var diff = targetDate - now;

        if (diff <= 0) {
          timerBox.textContent = '00:00:00';
          return;
        }

        var hours = Math.floor(diff / (1000 * 60 * 60));
        var minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        var seconds = Math.floor((diff % (1000 * 60)) / 1000);

        var hStr = hours < 10 ? '0' + hours : hours.toString();
        var mStr = minutes < 10 ? '0' + minutes : minutes.toString();
        var sStr = seconds < 10 ? '0' + seconds : seconds.toString();

      updateCountdown();
      var countdownTimer = setInterval(updateCountdown, 1000);
    }

    sectionEl._cleanup = function () {
      if (typeof timer !== 'undefined' && timer) clearInterval(timer);
      if (typeof countdownTimer !== 'undefined' && countdownTimer) clearInterval(countdownTimer);
      delete sectionEl.dataset.laabInit;
    };
  }

  function initAll() {
    document.querySelectorAll('.laab-bar').forEach(initAnnouncementBar);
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
    document.querySelectorAll('.laab-bar').forEach(function (el) {
      if (el._cleanup) el._cleanup();
    });
  });
})();
