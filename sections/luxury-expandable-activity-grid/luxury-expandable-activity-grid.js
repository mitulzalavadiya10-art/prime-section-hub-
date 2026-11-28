(function () {
  function initExpandableActivityGrid(section) {
    if (!section || section.dataset.eagInitialized === 'true') return;
    section.dataset.eagInitialized = 'true';

    const deck = section.querySelector('.eag-deck');
    const cards = Array.from(section.querySelectorAll('.eag-card'));

    if (!deck || cards.length === 0) return;

    // Handle click/tap events for desktop and mobile touch devices
    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        cards.forEach(function (c) {
          if (c !== card) c.classList.remove('eag-card--active');
        });
        card.classList.toggle('eag-card--active');
      });
    });
  }

  function loadAllSections() {
    document.querySelectorAll('.eag-section').forEach(initExpandableActivityGrid);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const eag = e.target.querySelector('.eag-section') || (e.target.classList.contains('eag-section') ? e.target : null);
      if (eag) initExpandableActivityGrid(eag);
    }
  });
})();
