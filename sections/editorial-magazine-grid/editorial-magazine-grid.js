/*
  Prime Section Hub — Editorial Magazine Grid
  Interactivity and Shopify Theme Editor live reload support.
*/
(function () {
  'use strict';

  function initEditorialMagazineGrid(sectionEl) {
    if (!sectionEl || sectionEl.dataset.emgInit === 'true') return;
    sectionEl.dataset.emgInit = 'true';

    // Add subtle hover tracking / image enhancement if needed
    var cards = sectionEl.querySelectorAll('.emg-card');
    cards.forEach(function (card) {
      card.addEventListener('mouseenter', function () {
        card.classList.add('is-hovered');
      });
      card.addEventListener('mouseleave', function () {
        card.classList.remove('is-hovered');
      });
    });
  }

  function initAll() {
    document.querySelectorAll('.emg-section').forEach(initEditorialMagazineGrid);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Editor support
  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:block:select', function (e) {
    var card = e.target ? e.target.closest('.emg-card') : null;
    if (card) {
      card.classList.add('is-hovered');
      setTimeout(function () {
        card.classList.remove('is-hovered');
      }, 1500);
    }
  });
})();
