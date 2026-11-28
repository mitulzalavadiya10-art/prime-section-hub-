/*
  Prime Section Hub - Before & After Slider Javascript
*/
(function() {
  function initBeforeAfterSlider(sliderInner) {
    if (!sliderInner) return;
    if (sliderInner.dataset.initialized === 'true') return;
    sliderInner.dataset.initialized = 'true';

    // Set initial position
    const initialPos = sliderInner.dataset.initialPosition || '50';
    sliderInner.style.setProperty('--clip-pos', initialPos + '%');

    let isDragging = false;

    function getPositionX(e) {
      if (e.touches && e.touches.length > 0) {
        return e.touches[0].clientX;
      }
      return e.clientX;
    }

    function move(clientX) {
      const rect = sliderInner.getBoundingClientRect();
      if (rect.width === 0) return;
      const x = clientX - rect.left;
      let percentage = (x / rect.width) * 100;
      
      // Clamp between 0 and 100
      if (percentage < 0) percentage = 0;
      if (percentage > 100) percentage = 100;

      sliderInner.style.setProperty('--clip-pos', percentage.toFixed(2) + '%');
    }

    function handleStart(e) {
      isDragging = true;
      sliderInner.classList.add('bas-dragging');
      window.addEventListener('mousemove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onTouchEnd);
      move(getPositionX(e));
    }

    function handleMove(e) {
      if (!isDragging) return;
      
      // Prevent page scrolling on mobile while dragging the slider
      if (e.cancelable) {
        e.preventDefault();
      }

      window.requestAnimationFrame(function() {
        if (isDragging) {
          move(getPositionX(e));
        }
      });
    }

    function handleEnd() {
      if (!isDragging) return;
      isDragging = false;
      sliderInner.classList.remove('bas-dragging');
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    }

    // Window event listeners with self-cleaning behavior
    const onMouseMove = function(e) {
      handleMove(e);
    };

    const onMouseUp = function() {
      handleEnd();
    };

    const onTouchMove = function(e) {
      handleMove(e);
    };

    const onTouchEnd = function() {
      handleEnd();
    };

    // Attach start listener to inner container only
    sliderInner.addEventListener('mousedown', handleStart);
    sliderInner.addEventListener('touchstart', handleStart, { passive: true });

    sliderInner._cleanup = function() {
      handleEnd();
      sliderInner.removeEventListener('mousedown', handleStart);
      sliderInner.removeEventListener('touchstart', handleStart);
      delete sliderInner.dataset.initialized;
    };
  }

  function initFeaturesCarousel(carousel) {
    if (!carousel) return;
    if (carousel.dataset.initialized === 'true') return;
    carousel.dataset.initialized = 'true';

    const items = carousel.querySelectorAll('.bas-feature-item');
    const totalItems = items.length;
    if (totalItems <= 1) return;

    let timer = null;

    function getNextIndex() {
      const width = carousel.clientWidth;
      if (width === 0) return 0;
      let index = Math.round(carousel.scrollLeft / width);
      return (index + 1) % totalItems;
    }

    function startAutoPlay() {
      timer = setInterval(function() {
        // Only run autoplay if the container is currently scrollable (active horizontal carousel on mobile)
        if (carousel.clientWidth >= carousel.scrollWidth) return;
        
        const nextIndex = getNextIndex();
        carousel.scrollTo({
          left: carousel.clientWidth * nextIndex,
          behavior: 'smooth'
        });
      }, 3000);
    }

    function stopAutoPlay() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    startAutoPlay();

    // Pause autoplay on interaction
    carousel.addEventListener('touchstart', stopAutoPlay, { passive: true });
    carousel.addEventListener('touchend', startAutoPlay, { passive: true });
    carousel.addEventListener('mouseenter', stopAutoPlay);
    carousel.addEventListener('mouseleave', startAutoPlay);

    carousel._cleanup = function() {
      stopAutoPlay();
      carousel.removeEventListener('touchstart', stopAutoPlay);
      carousel.removeEventListener('touchend', startAutoPlay);
      carousel.removeEventListener('mouseenter', stopAutoPlay);
      carousel.removeEventListener('mouseleave', startAutoPlay);
    };
  }

  function initAll() {
    document.querySelectorAll('.bas-slider-inner').forEach(initBeforeAfterSlider);
    document.querySelectorAll('.bas-features-carousel').forEach(initFeaturesCarousel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', function() {
    initAll();
  });

  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.bas-features-carousel').forEach(function(c) {
      if (c._cleanup) c._cleanup();
    });
  });
})();
