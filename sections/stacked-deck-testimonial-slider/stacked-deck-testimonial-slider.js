(function () {
  function initStackedDeckSlider(section) {
    if (!section || section.dataset.sdtInitialized === 'true') return;
    section.dataset.sdtInitialized = 'true';

    const box = section.querySelector('.sdt-box');
    const cards = Array.from(section.querySelectorAll('.sdt-card'));
    const textSlides = Array.from(section.querySelectorAll('.sdt-text-slide'));
    const prevBtn = section.querySelector('.sdt-nav-btn--prev');
    const nextBtn = section.querySelector('.sdt-nav-btn--next');
    const progressBar = section.querySelector('.sdt-nav-bar');

    if (!box || cards.length === 0) return;

    const N = cards.length;
    let currentIndex = 0;
    let isAnimating = false;
    let autoplayTimer = null;

    const isAutoplay = box.dataset.autoplay === 'true';
    const autoplaySpeedMs = (parseInt(box.dataset.speed, 10) || 5) * 1000;

    // Apply 3D card stack positions relative to current index
    function updateDeckPositions() {
      cards.forEach(function (card, index) {
        card.classList.remove('sdt-card--pos-0', 'sdt-card--pos-1', 'sdt-card--pos-2', 'sdt-card--pos-3', 'sdt-card--active');

        // Relative index in the deck stack from top to bottom
        const relativeIdx = (index - currentIndex + N) % N;

        if (relativeIdx === 0) {
          card.classList.add('sdt-card--pos-0', 'sdt-card--active');
        } else if (relativeIdx === 1) {
          card.classList.add('sdt-card--pos-1');
        } else if (relativeIdx === 2) {
          card.classList.add('sdt-card--pos-2');
        } else {
          card.classList.add('sdt-card--pos-3');
        }
      });

      // Update text slides
      textSlides.forEach(function (slide, index) {
        if (index === currentIndex) {
          slide.classList.add('sdt-text-slide--active');
        } else {
          slide.classList.remove('sdt-text-slide--active');
        }
      });

      // Update nav progress bar width
      if (progressBar) {
        const pct = ((currentIndex + 1) / N) * 100;
        progressBar.style.width = pct.toFixed(1) + '%';
      }
    }

    // Go to Next Slide with 3D Card Shuffle Slide-Out
    function nextSlide() {
      if (isAnimating || N <= 1) return;
      isAnimating = true;

      const topCard = cards[currentIndex];
      topCard.classList.add('sdt-card--slide-out');

      setTimeout(function () {
        currentIndex = (currentIndex + 1) % N;
        topCard.classList.remove('sdt-card--slide-out');
        updateDeckPositions();
        isAnimating = false;
      }, 420);
    }

    // Go to Previous Slide
    function prevSlide() {
      if (isAnimating || N <= 1) return;
      isAnimating = true;

      currentIndex = (currentIndex - 1 + N) % N;
      const topCard = cards[currentIndex];

      topCard.classList.add('sdt-card--slide-out');
      updateDeckPositions();

      setTimeout(function () {
        topCard.classList.remove('sdt-card--slide-out');
        isAnimating = false;
      }, 50);
    }

    // Controls
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        stopAutoplay();
        nextSlide();
        startAutoplay();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        stopAutoplay();
        prevSlide();
        startAutoplay();
      });
    }

    // Direct card click to shuffle next
    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        if (card.classList.contains('sdt-card--pos-0')) {
          stopAutoplay();
          nextSlide();
          startAutoplay();
        }
      });
    });

    // Auto Play Timer
    function startAutoplay() {
      if (isAutoplay && N > 1) {
        stopAutoplay();
        autoplayTimer = setInterval(nextSlide, autoplaySpeedMs);
      }
    }

    function stopAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = null;
      }
    }

    box.addEventListener('mouseenter', stopAutoplay);
    box.addEventListener('mouseleave', startAutoplay);

    // Initial positioning render & start autoplay
    updateDeckPositions();
    startAutoplay();

    section._cleanup = function() {
      stopAutoplay();
      delete section.dataset.sdtInitialized;
    };
  }

  function loadAllSections() {
    document.querySelectorAll('.sdt-section').forEach(initStackedDeckSlider);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const sdt = e.target.querySelector('.sdt-section') || (e.target.classList.contains('sdt-section') ? e.target : null);
      if (sdt) initStackedDeckSlider(sdt);
    }
  });

  document.addEventListener('shopify:section:unload', function () {
    document.querySelectorAll('.sdt-section').forEach(function (sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
