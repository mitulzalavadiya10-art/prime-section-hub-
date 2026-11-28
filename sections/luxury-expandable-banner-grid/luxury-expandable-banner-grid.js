/* Luxury Expandable Banner Grid JavaScript */
function initLebGrid() {
  const sections = document.querySelectorAll('[data-section-id]');
  if (!sections.length) return;

  sections.forEach((section) => {
    const grid = section.querySelector('[data-leb-grid]');
    if (!grid) return;

    if (grid.getAttribute('data-leb-initialized') === 'true') return;
    grid.setAttribute('data-leb-initialized', 'true');

    const cards = grid.querySelectorAll('[data-leb-card]');
    if (!cards.length) return;

    cards.forEach((card) => {
      function expandCard() {
        cards.forEach((c) => c.classList.remove('is-expanded'));
        card.classList.add('is-expanded');
      }

      card.addEventListener('mouseenter', expandCard);
      card.addEventListener('click', function (e) {
        // If clicking on link button, follow link normally
        if (e.target.closest('.leb-circle-btn')) return;
        expandCard();
      });
      card.addEventListener('focus', expandCard);
    });
  });
}

// Immediate execution & DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLebGrid);
} else {
  initLebGrid();
}

// Support Shopify Theme Editor dynamic re-rendering
if (typeof window !== 'undefined') {
  document.addEventListener('shopify:section:load', function (e) {
    const grid = e.target.querySelector('[data-leb-grid]');
    if (grid) {
      grid.removeAttribute('data-leb-initialized');
      initLebGrid();
    }
  });
  document.addEventListener('shopify:section:select', initLebGrid);
}
