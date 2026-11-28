/* Luxury Vertical Title Category Grid JavaScript */
function initLvtgSection() {
  const sections = document.querySelectorAll('[data-section-id]');
  if (!sections.length) return;

  sections.forEach((section) => {
    const grid = section.querySelector('.lvtg-grid');
    if (!grid) return;

    if (grid.getAttribute('data-lvtg-initialized') === 'true') return;
    grid.setAttribute('data-lvtg-initialized', 'true');
  });
}

// Immediate execution & DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLvtgSection);
} else {
  initLvtgSection();
}

// Support Shopify Theme Editor dynamic re-rendering
if (typeof window !== 'undefined') {
  document.addEventListener('shopify:section:load', function (e) {
    const grid = e.target.querySelector('.lvtg-grid');
    if (grid) {
      grid.removeAttribute('data-lvtg-initialized');
      initLvtgSection();
    }
  });
  document.addEventListener('shopify:section:select', initLvtgSection);
}
