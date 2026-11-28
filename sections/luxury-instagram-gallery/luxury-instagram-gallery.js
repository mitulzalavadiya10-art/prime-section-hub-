/*
  Prime Section Hub — Luxury Instagram Gallery
  Single-row slider arrow navigation, hover micro-interactions, and Theme Editor live reload support.
*/
(function () {
  'use strict';

  function initInstagramGallery(sectionEl) {
    if (!sectionEl) return;

    var grid = sectionEl.querySelector('.lig-grid');
    var prevBtn = sectionEl.querySelector('.lig-nav-prev');
    var nextBtn = sectionEl.querySelector('.lig-nav-next');

    if (grid) {
      function scrollTrack(direction) {
        var card = grid.querySelector('.lig-card');
        var cardWidth = card ? card.offsetWidth + 16 : 240;
        var amount = direction === 'next' ? cardWidth * 2 : -cardWidth * 2;
        grid.scrollBy({ left: amount, behavior: 'smooth' });
      }

      if (prevBtn) {
        prevBtn.addEventListener('click', function (e) {
          e.preventDefault();
          scrollTrack('prev');
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', function (e) {
          e.preventDefault();
          scrollTrack('next');
        });
      }
    }

    var cards = sectionEl.querySelectorAll('.lig-card');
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
    document.querySelectorAll('.lig-section').forEach(initInstagramGallery);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Editor Live Support
  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:block:select', function (e) {
    var card = e.target ? e.target.closest('.lig-card') : null;
    if (card) {
      card.classList.add('is-hovered');
      setTimeout(function () {
        card.classList.remove('is-hovered');
      }, 1500);
    }
  });
})();
