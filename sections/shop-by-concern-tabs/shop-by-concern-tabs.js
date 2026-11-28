(function () {
  function initShopByConcern(section) {
    if (!section || section.dataset.sbcInitialized === 'true') return;
    section.dataset.sbcInitialized = 'true';

    const nav = section.querySelector('.sbc-tabs-nav');
    const tabBtns = section.querySelectorAll('.sbc-tab-btn');
    const tabPanes = section.querySelectorAll('.sbc-tab-pane');
    const indicator = section.querySelector('.sbc-active-indicator');

    function updateIndicator(activeBtn) {
      if (!indicator || !activeBtn || !nav) return;
      const navRect = nav.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();

      const leftOffset = btnRect.left - navRect.left;
      const width = btnRect.width;

      indicator.style.transform = 'translateX(' + leftOffset + 'px)';
      indicator.style.width = width + 'px';
      indicator.classList.add('sbc-indicator--ready');
    }

    const activeBtn = section.querySelector('.sbc-tab-btn--active') || tabBtns[0];
    if (activeBtn) {
      setTimeout(function () {
        updateIndicator(activeBtn);
      }, 50);
    }

    const onResize = function () {
      const currentActive = section.querySelector('.sbc-tab-btn--active');
      if (currentActive) updateIndicator(currentActive);
    };
    window.addEventListener('resize', onResize, { passive: true });

    section._cleanup = function() {
      window.removeEventListener('resize', onResize);
      delete section.dataset.sbcInitialized;
    };

    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetId = this.dataset.tabTarget;
        if (!targetId) return;

        tabBtns.forEach(function (b) {
          b.classList.remove('sbc-tab-btn--active');
          b.setAttribute('aria-selected', 'false');
        });

        this.classList.add('sbc-tab-btn--active');
        this.setAttribute('aria-selected', 'true');
        updateIndicator(this);

        tabPanes.forEach(function (pane) {
          if (pane.id === targetId) {
            pane.classList.add('sbc-tab-pane--active');
          } else {
            pane.classList.remove('sbc-tab-pane--active');
          }
        });

        const activePane = section.querySelector('#' + targetId);
        if (activePane) {
          const reelVideos = activePane.querySelectorAll('video');
          reelVideos.forEach(function (vid) {
            if (vid.paused) vid.play().catch(function () {});
          });
        }
      });
    });
  }

  function loadAllSections() {
    document.querySelectorAll('.sbc-section').forEach(initShopByConcern);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const sbc = e.target.querySelector('.sbc-section') || (e.target.classList.contains('sbc-section') ? e.target : null);
      if (sbc) initShopByConcern(sbc);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    document.querySelectorAll('.sbc-section').forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
