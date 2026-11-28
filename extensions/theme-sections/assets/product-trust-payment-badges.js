(function () {
  'use strict';
  function initTrustBadges(container) {
    if (!container || container.dataset.ptpbInit === 'true') return;
    container.dataset.ptpbInit = 'true';
  }
  function initAll() {
    document.querySelectorAll('.ptpb-section-wrapper').forEach(initTrustBadges);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function (e) {
      const widget = e.target.querySelector('.ptpb-section-wrapper') || e.target;
      if (widget) initTrustBadges(widget);
    });
  }
})();
