/* Shoppable Lookbook Hotspots JavaScript */
(function () {
  function initShoppableLookbookHotspots(section) {
    if (!section || section.dataset.slhInitialized === 'true') return;
    section.dataset.slhInitialized = 'true';

    const hotspots = section.querySelectorAll('.js-slh-hotspot');

    hotspots.forEach(spot => {
      const trigger = spot.querySelector('.js-slh-pin-trigger');
      if (!trigger) return;

      trigger.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const isActive = spot.classList.contains('is-active');

        // Close all other popovers in this section
        hotspots.forEach(other => {
          if (other !== spot) {
            other.classList.remove('is-active');
          }
        });

        // Toggle current popover
        if (!isActive) {
          spot.classList.add('is-active');
        } else {
          spot.classList.remove('is-active');
        }
      });
    });

    // Close active popovers on outside click
    function handleOutsideClick(e) {
      if (!section.contains(e.target)) {
        hotspots.forEach(spot => spot.classList.remove('is-active'));
      }
    }
    document.addEventListener('click', handleOutsideClick);

    section._cleanupSlh = function () {
      document.removeEventListener('click', handleOutsideClick);
      section.dataset.slhInitialized = 'false';
    };
  }

  // DOM Content Loaded
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.slh-section').forEach(initShoppableLookbookHotspots);
  });

  // Shopify Theme Customizer events
  document.addEventListener('shopify:section:load', function (e) {
    const sec = e.target.classList.contains('slh-section') ? e.target : e.target.querySelector('.slh-section');
    if (sec) initShoppableLookbookHotspots(sec);
  });

  document.addEventListener('shopify:section:unload', function (e) {
    const sec = e.target.classList.contains('slh-section') ? e.target : e.target.querySelector('.slh-section');
    if (sec && typeof sec._cleanupSlh === 'function') {
      sec._cleanupSlh();
    }
  });

  document.addEventListener('shopify:block:select', function (e) {
    const block = e.target;
    const section = block.closest('.slh-section');
    if (!section) return;

    const hotspots = section.querySelectorAll('.js-slh-hotspot');
    hotspots.forEach(spot => spot.classList.remove('is-active'));
    block.classList.add('is-active');
  });
})();
