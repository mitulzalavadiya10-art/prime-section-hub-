(function() {
  function initReviewsSlider() {
    const sections = document.querySelectorAll('.sr-wrap');
    sections.forEach(section => {
      if (section.dataset.initialized) return;
      section.dataset.initialized = 'true';

      const track = section.querySelector('.sr-track');
      const arrowPrev = section.querySelector('.sr-arrow-prev');
      const arrowNext = section.querySelector('.sr-arrow-next');
      if (!track || !arrowPrev || !arrowNext) return;

      // 1. Intersection Observer for Entrance Animation
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            section.classList.add('sr-animated');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1 });
      observer.observe(section);

      // 2. Click scroll handler
      function getScrollStep() {
        const card = track.querySelector('.sr-card');
        if (!card) return 300;
        // Scroll one full card plus gap
        return card.getBoundingClientRect().width + 24; 
      }

      arrowPrev.addEventListener('click', () => {
        track.scrollBy({
          left: -getScrollStep(),
          behavior: 'smooth'
        });
      });

      arrowNext.addEventListener('click', () => {
        track.scrollBy({
          left: getScrollStep(),
          behavior: 'smooth'
        });
      });

      // 3. Toggle arrow disable states based on scroll position
      function updateArrowStates() {
        const scrollLeft = track.scrollLeft;
        const maxScroll = track.scrollWidth - track.clientWidth;

        // At the beginning
        if (scrollLeft <= 5) {
          arrowPrev.style.opacity = '0.35';
          arrowPrev.style.pointerEvents = 'none';
        } else {
          arrowPrev.style.opacity = '1';
          arrowPrev.style.pointerEvents = 'auto';
        }

        // At the end
        if (scrollLeft >= maxScroll - 5) {
          arrowNext.style.opacity = '0.35';
          arrowNext.style.pointerEvents = 'none';
        } else {
          arrowNext.style.opacity = '1';
          arrowNext.style.pointerEvents = 'auto';
        }
      }

      // Listen to scrolls to toggle arrow states
      let scrollTimeout;
      track.addEventListener('scroll', () => {
        if (scrollTimeout) window.cancelAnimationFrame(scrollTimeout);
        scrollTimeout = window.requestAnimationFrame(updateArrowStates);
      });

      // Initial run
      const initTimer = setTimeout(updateArrowStates, 100);

      section._cleanup = function() {
        observer.disconnect();
        clearTimeout(initTimer);
        if (scrollTimeout) window.cancelAnimationFrame(scrollTimeout);
        section.dataset.initialized = '';
      };
    });
  }

  // Init on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReviewsSlider);
  } else {
    initReviewsSlider();
  }

  // Theme customizer sync support
  document.addEventListener('shopify:section:load', initReviewsSlider);
  document.addEventListener('shopify:section:unload', function(e) {
    const sec = e.target.classList.contains('sr-wrap') ? e.target : e.target.querySelector('.sr-wrap');
    if (sec && typeof sec._cleanup === 'function') {
      sec._cleanup();
    }
  });
})();
