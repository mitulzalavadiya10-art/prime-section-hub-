/**
 * Luxury Trust Features Bar Script
 * Prime Section Hub
 */

(function () {
  function initTrustFeatures(sectionEl) {
    if (!sectionEl) return;
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.ltfb-section').forEach(initTrustFeatures);
  });

  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.ltfb-section');
    if (section) initTrustFeatures(section);
  });
})();
