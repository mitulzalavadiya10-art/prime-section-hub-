/*
  Prime Section Hub - Collection Arch Slider Javascript
*/
(function() {
  function initCollectionArchSlider(slider) {
    if (!slider) return;
    if (slider.dataset.initialized === 'true') return;
    slider.dataset.initialized = 'true';

    const prevBtn = slider.parentElement.querySelector('.tc-nav-prev');
    const nextBtn = slider.parentElement.querySelector('.tc-nav-next');

    function toggleArrows() {
      if (!prevBtn || !nextBtn) return;
      prevBtn.style.display = slider.scrollLeft <= 0 ? 'none' : 'flex';
      nextBtn.style.display = Math.ceil(slider.scrollLeft) >= slider.scrollWidth - slider.clientWidth - 1 ? 'none' : 'flex';
    }

    slider.addEventListener('scroll', toggleArrows, { passive: true });
    window.addEventListener('resize', toggleArrows, { passive: true });
    setTimeout(toggleArrows, 100);

    slider._cleanup = function() {
      slider.removeEventListener('scroll', toggleArrows);
      window.removeEventListener('resize', toggleArrows);
      delete slider.dataset.initialized;
    };

    if (prevBtn) {
      prevBtn.onclick = function() {
        slider.scrollBy({ left: -slider.offsetWidth, behavior: 'smooth' });
      };
    }
    if (nextBtn) {
      nextBtn.onclick = function() {
        slider.scrollBy({ left: slider.offsetWidth, behavior: 'smooth' });
      };
    }
  }

  function initAll() {
    document.querySelectorAll('.tc-arch-slider').forEach(initCollectionArchSlider);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', () => {
    initAll();
  });

  document.addEventListener('shopify:section:unload', () => {
    document.querySelectorAll('.tc-arch-slider').forEach((slider) => {
      if (slider._cleanup) slider._cleanup();
    });
  });
})();
