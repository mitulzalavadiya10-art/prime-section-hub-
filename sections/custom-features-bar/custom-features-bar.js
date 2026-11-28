/*
  Prime Section Hub - Custom Features Bar Javascript
*/
(function() {
  function initMobileAutoScroll(container) {
    if (!container || window.innerWidth > 990) return;
    if (container.dataset.initialized === 'true') return;
    container.dataset.initialized = 'true';
    
    let scrollInterval;
    let currentIndex = 0;
    const blocks = container.querySelectorAll('.ff-feature-block');
    const totalBlocks = blocks.length;
    if (totalBlocks <= 1) return;

    function startAutoScroll() {
      scrollInterval = setInterval(() => {
        currentIndex++;
        if (currentIndex >= totalBlocks) {
          currentIndex = 0;
          container.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          container.scrollBy({ left: container.clientWidth, behavior: 'smooth' });
        }
      }, 3000);
    }

    function stopAutoScroll() {
      clearInterval(scrollInterval);
    }

    startAutoScroll();
    container.addEventListener('touchstart', stopAutoScroll, {passive: true});
    container.addEventListener('touchend', startAutoScroll, {passive: true});

    container._cleanup = function() {
      stopAutoScroll();
      container.removeEventListener('touchstart', stopAutoScroll);
      container.removeEventListener('touchend', startAutoScroll);
      delete container.dataset.initialized;
    };
  }

  function initAll() {
    document.querySelectorAll('.ff-features-container').forEach(initMobileAutoScroll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.ff-features-container').forEach(function(c) {
      if (c._cleanup) c._cleanup();
    });
  });

  document.addEventListener('shopify:block:load', function(event) {
    const block = document.getElementById('shopify-section-' + event.detail.blockId);
    if (block) {
      const container = block.querySelector('.ff-features-container');
      if (container) {
        delete container.dataset.initialized;
        initMobileAutoScroll(container);
      }
    }
  });
})();
