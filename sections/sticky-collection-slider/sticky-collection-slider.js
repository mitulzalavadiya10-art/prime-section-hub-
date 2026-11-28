// Sticky Collection Slider JavaScript

(function () {
  const initSlider = () => {
    document.querySelectorAll('.scs-wrapper').forEach((wrapper) => {
      if (wrapper.dataset.initialized === 'true') return;
      wrapper.dataset.initialized = 'true';

      const track = wrapper.querySelector('.scs-track');
      const prevBtn = wrapper.querySelector('.scs-arrow-prev');
      const nextBtn = wrapper.querySelector('.scs-arrow-next');

      if (!track || !prevBtn || !nextBtn) return;

      const updateButtons = () => {
        const scrollLeft = track.scrollLeft;
        const maxScroll = track.scrollWidth - track.clientWidth;

        // Use a threshold of 5px for scroll position differences
        if (scrollLeft <= 5) {
          prevBtn.classList.add('disabled');
        } else {
          prevBtn.classList.remove('disabled');
        }

        if (scrollLeft >= maxScroll - 5) {
          nextBtn.classList.add('disabled');
        } else {
          nextBtn.classList.remove('disabled');
        }
      };

      const getScrollAmount = () => {
        const firstCard = track.querySelector('.scs-card-item');
        if (firstCard) {
          // Scroll by one card width + gap
          const style = window.getComputedStyle(track);
          const gap = parseFloat(style.gap) || 0;
          return firstCard.offsetWidth + gap;
        }
        return 300;
      };

      prevBtn.addEventListener('click', () => {
        track.scrollBy({ left: -getScrollAmount(), behavior: 'smooth' });
      });

      nextBtn.addEventListener('click', () => {
        track.scrollBy({ left: getScrollAmount(), behavior: 'smooth' });
      });

      track.addEventListener('scroll', updateButtons, { passive: true });
      window.addEventListener('resize', updateButtons, { passive: true });

      wrapper._cleanup = () => {
        track.removeEventListener('scroll', updateButtons);
        window.removeEventListener('resize', updateButtons);
        delete wrapper.dataset.initialized;
      };

      // Initial check
      setTimeout(updateButtons, 200);
    });
  };

  // Run on page load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSlider);
  } else {
    initSlider();
  }

  // Shopify Theme Editor compatibility
  document.addEventListener('shopify:section:load', initSlider);
  document.addEventListener('shopify:block:select', initSlider);
  document.addEventListener('shopify:section:unload', () => {
    document.querySelectorAll('.scs-wrapper').forEach((wrapper) => {
      if (wrapper._cleanup) wrapper._cleanup();
    });
  });
})();
