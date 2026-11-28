(function () {
  'use strict';

  function initHelixStackingCards() {
    const sections = document.querySelectorAll('.hsc-section');

    sections.forEach((section) => {
      if (section.dataset.initialized === 'true') return;
      section.dataset.initialized = 'true';

      const cards = Array.from(section.querySelectorAll('[data-hsc-card]'));
      if (cards.length === 0) return;

      let ticking = false;

      function updateCardStack() {
        const viewportHeight = window.innerHeight;

        cards.forEach((card, index) => {
          const innerCard = card.querySelector('.hsc-card-inner');
          if (!innerCard) return;

          const nextCard = cards[index + 1];

          if (nextCard) {
            const nextRect = nextCard.getBoundingClientRect();
            const stickyTopOffset = 80 + (index * 20);

            // Calculate continuous scroll progress as nextCard approaches sticky position
            const startDistance = viewportHeight * 0.88;
            const currentTop = nextRect.top;

            if (currentTop < startDistance) {
              const totalRange = Math.max(startDistance - stickyTopOffset, 1);
              const covered = startDistance - currentTop;
              let progress = Math.min(Math.max(covered / totalRange, 0), 1);

              // Ease progress curve for buttery-smooth scaling
              const easedProgress = Math.pow(progress, 1.15);

              const scale = 1 - (easedProgress * 0.12); // 1.0 -> 0.88
              const brightness = 1 - (easedProgress * 0.40); // 1.0 -> 0.60
              const blurVal = easedProgress * 1.5; // 0px -> 1.5px
              const opacity = 1 - (easedProgress * 0.18); // 1.0 -> 0.82

              innerCard.style.transform = `scale(${scale.toFixed(4)})`;
              innerCard.style.filter = `brightness(${brightness.toFixed(4)}) blur(${blurVal.toFixed(2)}px)`;
              innerCard.style.opacity = opacity.toFixed(4);
            } else {
              innerCard.style.transform = 'scale(1)';
              innerCard.style.filter = 'brightness(1)';
              innerCard.style.opacity = '1';
            }
          } else {
            innerCard.style.transform = 'scale(1)';
            innerCard.style.filter = 'brightness(1)';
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

      section._cleanup = function() {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        delete section.dataset.initialized;
      };

      updateCardStack();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHelixStackingCards);
  } else {
    initHelixStackingCards();
  }

  document.addEventListener('shopify:section:load', initHelixStackingCards);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.hsc-section').forEach(function(s) {
      if (s._cleanup) s._cleanup();
    });
  });
})();

