/**
 * Editorial Press Quotes Slider Component
 */
(function() {
  function initEditorialQuotes(section) {
    if (!section) return;
    if (section.dataset.initialized === 'true') return;
    section.dataset.initialized = 'true';

    var track = section.querySelector('.epq-track');
    var cards = section.querySelectorAll('.epq-card');
    var prevBtn = section.querySelector('.epq-prev-btn');
    var nextBtn = section.querySelector('.epq-next-btn');
    var dots = section.querySelectorAll('.epq-dot');
    var totalCards = cards.length;

    if (!track || totalCards === 0) return;

    var currentIndex = 0;
    var autoplayInterval = null;
    var isAutoplay = section.getAttribute('data-autoplay') === 'true';
    var autoplaySpeed = parseInt(section.getAttribute('data-autoplay-speed'), 10) || 5000;

    function getVisibleCols() {
      if (window.innerWidth <= 640) return 1;
      if (window.innerWidth <= 990) return 2;
      return 3;
    }

    function getMaxIndex() {
      var visible = getVisibleCols();
      return Math.max(0, totalCards - visible);
    }

    function updateSlider(index) {
      var maxIdx = getMaxIndex();
      currentIndex = Math.max(0, Math.min(index, maxIdx));

      var visible = getVisibleCols();
      var cardWidthPct = 100 / visible;
      var offsetPct = currentIndex * cardWidthPct;

      track.style.transform = 'translateX(-' + offsetPct + '%)';

      if (prevBtn) prevBtn.disabled = currentIndex === 0;
      if (nextBtn) nextBtn.disabled = currentIndex >= maxIdx;

      dots.forEach(function(dot, idx) {
        if (idx === currentIndex) {
          dot.classList.add('epq-dot--active');
        } else {
          dot.classList.remove('epq-dot--active');
        }
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function() {
        updateSlider(currentIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function() {
        updateSlider(currentIndex + 1);
      });
    }

    dots.forEach(function(dot) {
      dot.addEventListener('click', function() {
        var idx = parseInt(this.getAttribute('data-index'), 10);
        updateSlider(idx);
      });
    });

    function nextSlide() {
      var maxIdx = getMaxIndex();
      if (currentIndex >= maxIdx) {
        updateSlider(0);
      } else {
        updateSlider(currentIndex + 1);
      }
    }

    function prevSlide() {
      updateSlider(currentIndex - 1);
    }

    // Touch Swipe
    var touchStartX = 0;
    var touchEndX = 0;
    track.addEventListener('touchstart', function(e) {
      touchStartX = e.changedTouches[0].screenX;
      if (autoplayInterval) clearInterval(autoplayInterval);
    }, { passive: true });

    track.addEventListener('touchend', function(e) {
      touchEndX = e.changedTouches[0].screenX;
      var diff = touchStartX - touchEndX;
      if (Math.abs(diff) > 40) {
        if (diff > 0) nextSlide();
        else prevSlide();
      }
      startAutoplay();
    }, { passive: true });

    // Autoplay
    function startAutoplay() {
      if (!isAutoplay) return;
      if (autoplayInterval) clearInterval(autoplayInterval);
      autoplayInterval = setInterval(nextSlide, autoplaySpeed);
    }

    startAutoplay();

    section.addEventListener('mouseenter', function() {
      if (autoplayInterval) clearInterval(autoplayInterval);
    });

    section.addEventListener('mouseleave', function() {
      startAutoplay();
    });

    var onResize = function() {
      updateSlider(currentIndex);
    };
    window.addEventListener('resize', onResize, { passive: true });

    section._cleanup = function() {
      if (autoplayInterval) clearInterval(autoplayInterval);
      window.removeEventListener('resize', onResize);
      delete section.dataset.initialized;
    };
  }

  function initAll() {
    document.querySelectorAll('.epq-section').forEach(initEditorialQuotes);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.epq-section').forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
