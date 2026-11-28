/**
 * Interactive Shop the Look Hotspots Section Controller
 * Connects lifestyle image hotspot pins to corresponding product cards with smooth transitions.
 */
(function () {
  function initLookbookSection(sectionElem) {
    if (!sectionElem) return;

    const hotspots = Array.from(sectionElem.querySelectorAll('.ilh-hotspot'));
    const cards = Array.from(sectionElem.querySelectorAll('.ilh-product-card'));
    const dots = Array.from(sectionElem.querySelectorAll('.ilh-dot'));
    const prevBtn = sectionElem.querySelector('.ilh-nav-btn--prev');
    const nextBtn = sectionElem.querySelector('.ilh-nav-btn--next');

    const total = Math.min(hotspots.length, cards.length);
    if (total === 0) return;

    let currentIndex = 0;

    function goToSlide(index) {
      if (index < 0) index = total - 1;
      if (index >= total) index = 0;
      currentIndex = index;

      // Update Hotspots
      hotspots.forEach((pin, idx) => {
        if (idx === currentIndex) {
          pin.classList.add('is-active');
          pin.setAttribute('aria-expanded', 'true');
        } else {
          pin.classList.remove('is-active');
          pin.setAttribute('aria-expanded', 'false');
        }
      });

      // Update Product Cards
      cards.forEach((card, idx) => {
        if (idx === currentIndex) {
          card.classList.add('is-active');
        } else {
          card.classList.remove('is-active');
        }
      });

      // Update Dots
      dots.forEach((dot, idx) => {
        if (idx === currentIndex) {
          dot.classList.add('is-active');
        } else {
          dot.classList.remove('is-active');
        }
      });
    }

    // Hotspot Click & Hover events
    hotspots.forEach((pin, idx) => {
      pin.addEventListener('click', function (e) {
        e.preventDefault();
        goToSlide(idx);
      });
      pin.addEventListener('mouseenter', function () {
        goToSlide(idx);
      });
    });

    // Arrow Controls
    if (prevBtn) {
      prevBtn.addEventListener('click', function (e) {
        e.preventDefault();
        goToSlide(currentIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function (e) {
        e.preventDefault();
        goToSlide(currentIndex + 1);
      });
    }

    // Dot Controls
    dots.forEach((dot, idx) => {
      dot.addEventListener('click', function (e) {
        e.preventDefault();
        goToSlide(idx);
      });
    });

    // Touch swipe support on cards slider
    const slider = sectionElem.querySelector('.ilh-cards-slider');
    if (slider) {
      let touchStartX = 0;
      slider.addEventListener('touchstart', function (e) {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });

      slider.addEventListener('touchend', function (e) {
        const touchEndX = e.changedTouches[0].screenX;
        const diff = touchStartX - touchEndX;
        if (Math.abs(diff) > 40) {
          if (diff > 0) goToSlide(currentIndex + 1);
          else goToSlide(currentIndex - 1);
        }
      }, { passive: true });
    }

    // Initial activation
    goToSlide(0);
  }

  function initAll() {
    document.querySelectorAll('.ilh-section').forEach(initLookbookSection);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target.classList.contains('ilh-section') || e.target.querySelector('.ilh-section')) {
      initAll();
    }
  });

  document.addEventListener('shopify:block:select', function (e) {
    const block = e.target;
    const parentSection = block.closest('.ilh-section');
    if (parentSection) {
      const allBlocks = Array.from(parentSection.querySelectorAll('.ilh-product-card'));
      const index = allBlocks.indexOf(block);
      if (index !== -1) {
        const hotspots = Array.from(parentSection.querySelectorAll('.ilh-hotspot'));
        if (hotspots[index]) {
          hotspots[index].click();
        }
      }
    }
  });
})();
