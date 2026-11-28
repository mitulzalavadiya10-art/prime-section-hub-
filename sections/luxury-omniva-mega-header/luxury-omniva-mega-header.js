/**
 * Omniva Luxury Mega Header Script
 * Prime Section Hub
 * Handles mobile navigation drawer toggling.
 */

(function () {
  function initOmnivaHeader(sectionEl) {
    if (!sectionEl) return;

    const toggleBtn = sectionEl.querySelector('.lomh-mobile-toggle');
    const drawer = sectionEl.querySelector('.lomh-drawer');
    const overlay = sectionEl.querySelector('.lomh-drawer-overlay');
    const closeBtn = sectionEl.querySelector('.lomh-drawer-close');

    if (!toggleBtn || !drawer || !overlay) return;

    function openDrawer() {
      drawer.classList.add('is-active');
      overlay.classList.add('is-active');
      document.body.style.overflow = 'hidden';
    }

    function closeDrawer() {
      drawer.classList.remove('is-active');
      overlay.classList.remove('is-active');
      document.body.style.overflow = '';
    }

    toggleBtn.addEventListener('click', openDrawer);
    overlay.addEventListener('click', closeDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lomh-section').forEach(initOmnivaHeader);
  });

  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lomh-section');
    if (section) initOmnivaHeader(section);
  });

  document.addEventListener('shopify:section:unload', function () {
    document.body.style.overflow = '';
  });
})();
