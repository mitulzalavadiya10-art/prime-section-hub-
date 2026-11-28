/* Stacked Card Deck Scroll Stacking Physics */
(function () {
  'use strict';

  function initStackedCardDeck(container) {
    const scope = container || document;
    const decks = scope.querySelectorAll('[data-scd-deck]');

    decks.forEach((deck) => {
      if (deck.dataset.scdInit === 'true') return;
      deck.dataset.scdInit = 'true';

      const cardWrappers = Array.from(deck.querySelectorAll('[data-scd-card]'));
      if (cardWrappers.length === 0) return;

      let ticking = false;

      function updateCardStack() {
        const viewportHeight = window.innerHeight;

        cardWrappers.forEach((card, index) => {
          const innerCard = card.querySelector('.scd-card-inner');
          if (!innerCard) return;

          // Calculate cumulative stacking progress from all cards below/after this card
          let totalOverlayProgress = 0;

          for (let i = index + 1; i < cardWrappers.length; i++) {
            const nextCard = cardWrappers[i];
            const nextRect = nextCard.getBoundingClientRect();
            const stickyTopOffset = 90 + (index * 20);
            const startDistance = viewportHeight * 0.85;
            const currentTop = nextRect.top;

            if (currentTop < startDistance) {
              const totalRange = Math.max(startDistance - stickyTopOffset, 1);
              const covered = startDistance - currentTop;
              const progress = Math.min(Math.max(covered / totalRange, 0), 1);
              totalOverlayProgress += progress;
            }
          }

          if (totalOverlayProgress > 0) {
            // Continuous smooth scale reduction & subtle blur / dimming
            const scale = Math.max(0.78, 1 - (totalOverlayProgress * 0.08));
            const brightness = Math.max(0.55, 1 - (totalOverlayProgress * 0.25));
            const blurVal = Math.min(3, totalOverlayProgress * 1.2);
            const opacity = Math.max(0.7, 1 - (totalOverlayProgress * 0.12));
            const translateY = Math.min(20, totalOverlayProgress * 8);

            innerCard.style.transform = `scale(${scale.toFixed(4)}) translateY(-${translateY.toFixed(1)}px)`;
            innerCard.style.filter = `brightness(${brightness.toFixed(4)}) blur(${blurVal.toFixed(2)}px)`;
            innerCard.style.opacity = opacity.toFixed(4);
          } else {
            innerCard.style.transform = 'scale(1) translateY(0px)';
            innerCard.style.filter = 'brightness(1) blur(0px)';
            innerCard.style.opacity = '1';
          }
        });

        ticking = false;
      }

      function onScroll() {
        if (!ticking) {
          requestAnimationFrame(updateCardStack);
          ticking = true;
        }
      }

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      updateCardStack();

      deck._scdCleanup = function () {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        deck.dataset.scdInit = 'false';
      };
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initStackedCardDeck();
    });
  } else {
    initStackedCardDeck();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (event.target && event.target.querySelector && event.target.querySelector('[data-scd-deck]')) {
      const d = event.target.querySelector('[data-scd-deck]');
      if (d && d._scdCleanup) d._scdCleanup();
    }
    initStackedCardDeck(event.target);
  });

  document.addEventListener('shopify:section:unload', function (event) {
    if (event.target && event.target.querySelector && event.target.querySelector('[data-scd-deck]')) {
      const d = event.target.querySelector('[data-scd-deck]');
      if (d && d._scdCleanup) d._scdCleanup();
    }
  });

  document.addEventListener('shopify:section:select', function (event) {
    initStackedCardDeck(event.target);
  });
  document.addEventListener('shopify:section:reorder', function (event) {
    initStackedCardDeck(event.target);
  });
})();


