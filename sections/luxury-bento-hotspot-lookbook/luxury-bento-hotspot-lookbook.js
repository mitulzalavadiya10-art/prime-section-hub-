(function () {
  function initBentoHotspots(section) {
    if (!section || section.dataset.lbhInitialized === 'true') return;
    section.dataset.lbhInitialized = 'true';

    const pins = section.querySelectorAll('.lbh-pin');

    pins.forEach(function (pin) {
      const btn = pin.querySelector('.lbh-pin-btn');
      if (!btn) return;

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isActive = pin.classList.contains('lbh-pin--active');
        pins.forEach(p => p.classList.remove('lbh-pin--active'));

        if (!isActive) {
          pin.classList.add('lbh-pin--active');
        }
      });
    });

    function handleDocClick(e) {
      if (!section.contains(e.target)) {
        pins.forEach(p => p.classList.remove('lbh-pin--active'));
      }
    }
    document.addEventListener('click', handleDocClick);

    section._cleanupLbh = function () {
      document.removeEventListener('click', handleDocClick);
      section.dataset.lbhInitialized = 'false';
    };
  }

  function loadAllSections() {
    document.querySelectorAll('.lbh-section').forEach(initBentoHotspots);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const lbh = e.target.querySelector('.lbh-section') || (e.target.classList.contains('lbh-section') ? e.target : null);
      if (lbh) initBentoHotspots(lbh);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const lbh = e.target.querySelector('.lbh-section') || (e.target.classList.contains('lbh-section') ? e.target : null);
      if (lbh && typeof lbh._cleanupLbh === 'function') {
        lbh._cleanupLbh();
      }
    }
  });
})();
