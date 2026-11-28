/**
 * Omniva Luxury Footer Script
 * Prime Section Hub
 * Handles collapsible accordion dropdown menus on mobile screens.
 */

(function () {
  function initOmnivaFooter(sectionEl) {
    if (!sectionEl) return;

    const menuCols = sectionEl.querySelectorAll('.lof-col-menu');

    menuCols.forEach(function (col) {
      const toggle = col.querySelector('.lof-accordion-toggle');
      if (!toggle) return;

      toggle.addEventListener('click', function (e) {
        if (window.innerWidth > 768) return; // Desktop view remains expanded
        e.preventDefault();
        col.classList.toggle('is-open');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lof-section').forEach(initOmnivaFooter);
  });

  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lof-section');
    if (section) initOmnivaFooter(section);
  });
})();
