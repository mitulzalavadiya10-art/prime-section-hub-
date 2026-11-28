/**
 * Luxury Category Mosaic Section Script
 * Handles mobile slider interactions, scroll snap detection, and Shopify theme customizer events.
 */

(function () {
  function initMosaicSection(sectionEl) {
    if (!sectionEl) return;
    if (sectionEl.dataset.lmcInitialized === 'true') return;
    sectionEl.dataset.lmcInitialized = 'true';

    const grid = sectionEl.querySelector('.lmc-mosaic-grid');
    const dotsContainer = sectionEl.querySelector('.lmc-mobile-dots');
    if (!grid || !dotsContainer) return;

    const dots = dotsContainer.querySelectorAll('.lmc-dot');
    if (!dots.length) return;

    // Detect horizontal scroll in slider mode
    let scrollTimeout = null;
    const onScroll = function () {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(function () {
        const scrollLeft = grid.scrollLeft;
        const totalWidth = grid.scrollWidth - grid.clientWidth;
        if (totalWidth <= 0) return;

        const progress = scrollLeft / totalWidth;
        const activeIndex = Math.min(
          dots.length - 1,
          Math.max(0, Math.round(progress * (dots.length - 1)))
        );

        dots.forEach(function (dot, i) {
          if (i === activeIndex) {
            dot.classList.add('lmc-dot--active');
          } else {
            dot.classList.remove('lmc-dot--active');
          }
        });
      }, 50);
    };

    grid.addEventListener('scroll', onScroll, { passive: true });

    // Clicking dots scrolls to card
    const dotHandlers = [];
    dots.forEach(function (dot, idx) {
      const onClick = function () {
        const totalWidth = grid.scrollWidth - grid.clientWidth;
        const targetScroll = (idx / (dots.length - 1)) * totalWidth;
        grid.scrollTo({
          left: targetScroll,
          behavior: 'smooth',
        });
      };
      dot.addEventListener('click', onClick);
      dotHandlers.push({ dot, onClick });
    });

    sectionEl._cleanup = function () {
      if (scrollTimeout) {
        clearTimeout(scrollTimeout);
        scrollTimeout = null;
      }
      grid.removeEventListener('scroll', onScroll);
      dotHandlers.forEach(function (item) {
        item.dot.removeEventListener('click', item.onClick);
      });
      delete sectionEl.dataset.lmcInitialized;
    };
  }

  // Initialize on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lmc-section').forEach(initMosaicSection);
  });

  // Shopify Theme Editor Live Reload support
  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lmc-section');
    if (section) {
      if (section._cleanup) section._cleanup();
      initMosaicSection(section);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const section = e.target.querySelector('.lmc-section') || (e.target.classList.contains('lmc-section') ? e.target : null);
      if (section && section._cleanup) {
        section._cleanup();
      }
    }
  });
})();
