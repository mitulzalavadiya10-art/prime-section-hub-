(function () {
  'use strict';

  function initEgoiste3DLookbook() {
    const sections = document.querySelectorAll('.e3dl-section');

    sections.forEach((section) => {
      if (section.dataset.initialized === 'true') return;
      section.dataset.initialized = 'true';

      const viewport = section.querySelector('[data-e3dl-viewport]');
      const cards = Array.from(section.querySelectorAll('[data-e3dl-card]'));
      const bgSlides = Array.from(section.querySelectorAll('[data-e3dl-bg-index]'));
      const prevBtn = section.querySelector('[data-e3dl-prev]');
      const nextBtn = section.querySelector('[data-e3dl-next]');

      if (cards.length === 0) return;

      let activeIndex = 0;
      let total = cards.length;
      let isAnimating = false;

      function render3DPositions() {
        const sampleCard = cards[0];
        const isMobile = window.innerWidth <= 768;

        if (isMobile) {
          // ─── MOBILE: Horizontal 3D Carousel (Cards peek Left & Right) ───
          const cardWidth = sampleCard ? sampleCard.offsetWidth || 240 : 240;
          const offsetX = Math.round(cardWidth * 0.84);

          cards.forEach((card, i) => {
            let normOffset = ((i - activeIndex) % total + total) % total;
            if (normOffset > total / 2) normOffset -= total;

            let translateX = 0;
            let translateZ = 0;
            let rotateY = 0;
            let scale = 1;
            let opacity = 0;
            let zIndex = 0;
            let filter = 'none';

            if (normOffset === 0) {
              // Center Active Card
              translateX = 0;
              translateZ = 0;
              rotateY = 0;
              scale = 1;
              opacity = 1;
              zIndex = 30;
              filter = 'none';
              card.classList.add('e3dl-card-active');
            } else if (normOffset === -1) {
              // Left Card (peeking from left edge)
              translateX = -offsetX;
              translateZ = -100;
              rotateY = 15;
              scale = 0.88;
              opacity = 0.75;
              zIndex = 20;
              filter = 'blur(0.5px)';
              card.classList.remove('e3dl-card-active');
            } else if (normOffset === 1) {
              // Right Card (peeking from right edge)
              translateX = offsetX;
              translateZ = -100;
              rotateY = -15;
              scale = 0.88;
              opacity = 0.75;
              zIndex = 20;
              filter = 'blur(0.5px)';
              card.classList.remove('e3dl-card-active');
            } else if (normOffset === -2) {
              // Far Left
              translateX = Math.round(-offsetX * 1.75);
              translateZ = -220;
              rotateY = 30;
              scale = 0.72;
              opacity = 0.25;
              zIndex = 10;
              filter = 'blur(2px)';
              card.classList.remove('e3dl-card-active');
            } else if (normOffset === 2) {
              // Far Right
              translateX = Math.round(offsetX * 1.75);
              translateZ = -220;
              rotateY = -30;
              scale = 0.72;
              opacity = 0.25;
              zIndex = 10;
              filter = 'blur(2px)';
              card.classList.remove('e3dl-card-active');
            } else {
              // Hidden
              translateX = normOffset < 0 ? Math.round(-offsetX * 2.4) : Math.round(offsetX * 2.4);
              translateZ = -320;
              rotateY = normOffset < 0 ? 40 : -40;
              scale = 0.5;
              opacity = 0;
              zIndex = 0;
              filter = 'blur(4px)';
              card.classList.remove('e3dl-card-active');
            }

            card.style.transform = `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`;
            card.style.opacity = opacity.toString();
            card.style.zIndex = zIndex.toString();
            card.style.filter = filter;
            card.style.pointerEvents = normOffset === 0 ? 'auto' : 'none';
          });
        } else {
          // ─── DESKTOP: Vertical 3D Cylinder Reel (Cards stack Top & Bottom) ───
          const cardHeight = sampleCard ? sampleCard.offsetHeight || 520 : 520;
          const offsetY = Math.round(cardHeight * 0.72);

          cards.forEach((card, i) => {
            let normOffset = ((i - activeIndex) % total + total) % total;
            if (normOffset > total / 2) normOffset -= total;

            let translateY = 0;
            let translateZ = 0;
            let rotateX = 0;
            let scale = 1;
            let opacity = 0;
            let zIndex = 0;
            let filter = 'none';

            if (normOffset === 0) {
              // Active Center Card
              translateY = 0;
              translateZ = 0;
              rotateX = 0;
              scale = 1;
              opacity = 1;
              zIndex = 30;
              filter = 'none';
              card.classList.add('e3dl-card-active');
            } else if (normOffset === -1) {
              // Card Above
              translateY = -offsetY;
              translateZ = -140;
              rotateX = 22;
              scale = 0.85;
              opacity = 0.75;
              zIndex = 20;
              filter = 'blur(0.5px)';
              card.classList.remove('e3dl-card-active');
            } else if (normOffset === 1) {
              // Card Below
              translateY = offsetY;
              translateZ = -140;
              rotateX = -22;
              scale = 0.85;
              opacity = 0.75;
              zIndex = 20;
              filter = 'blur(0.5px)';
              card.classList.remove('e3dl-card-active');
            } else if (normOffset === -2) {
              // Far Above
              translateY = Math.round(-offsetY * 1.8);
              translateZ = -280;
              rotateX = 38;
              scale = 0.68;
              opacity = 0.25;
              zIndex = 10;
              filter = 'blur(2px)';
              card.classList.remove('e3dl-card-active');
            } else if (normOffset === 2) {
              // Far Below
              translateY = Math.round(offsetY * 1.8);
              translateZ = -280;
              rotateX = -38;
              scale = 0.68;
              opacity = 0.25;
              zIndex = 10;
              filter = 'blur(2px)';
              card.classList.remove('e3dl-card-active');
            } else {
              // Hidden
              translateY = normOffset < 0 ? Math.round(-offsetY * 2.5) : Math.round(offsetY * 2.5);
              translateZ = -380;
              rotateX = normOffset < 0 ? 45 : -45;
              scale = 0.5;
              opacity = 0;
              zIndex = 0;
              filter = 'blur(4px)';
              card.classList.remove('e3dl-card-active');
            }

            card.style.transform = `translate3d(0, ${translateY}px, ${translateZ}px) rotateX(${rotateX}deg) scale(${scale})`;
            card.style.opacity = opacity.toString();
            card.style.zIndex = zIndex.toString();
            card.style.filter = filter;
            card.style.pointerEvents = normOffset === 0 ? 'auto' : 'none';
          });
        }

        // Sync Full-Bleed Ambient Background Slide
        bgSlides.forEach((bg) => {
          const bgIndex = parseInt(bg.getAttribute('data-e3dl-bg-index') || '0', 10);
          if (bgIndex === activeIndex) {
            bg.classList.add('e3dl-bg-active');
          } else {
            bg.classList.remove('e3dl-bg-active');
          }
        });
      }

      function rollNext() {
        if (isAnimating) return;
        isAnimating = true;
        activeIndex = (activeIndex + 1) % total;
        render3DPositions();
        setTimeout(() => { isAnimating = false; }, 450);
      }

      function rollPrev() {
        if (isAnimating) return;
        isAnimating = true;
        activeIndex = (activeIndex - 1 + total) % total;
        render3DPositions();
        setTimeout(() => { isAnimating = false; }, 450);
      }

      if (prevBtn) prevBtn.addEventListener('click', rollNext);
      if (nextBtn) nextBtn.addEventListener('click', rollPrev);

      // Touch / Drag Gestures for both Mobile & Desktop
      let startX = 0;
      let startY = 0;
      let isDragging = false;

      if (viewport) {
        viewport.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches[0]) {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            isDragging = true;
          }
        }, { passive: true });

        viewport.addEventListener('touchend', (e) => {
          if (!isDragging) return;
          isDragging = false;
          if (e.changedTouches && e.changedTouches[0]) {
            const deltaX = e.changedTouches[0].clientX - startX;
            const deltaY = e.changedTouches[0].clientY - startY;

            const isMobile = window.innerWidth <= 768;

            if (isMobile) {
              if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
                if (deltaX < 0) {
                  rollNext(); // Swipe left -> Next card
                } else {
                  rollPrev(); // Swipe right -> Prev card
                }
              }
            } else {
              if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 30) {
                if (deltaY > 0) {
                  rollPrev();
                } else {
                  rollNext();
                }
              }
            }
          }
        }, { passive: true });
      }

      window.addEventListener('resize', render3DPositions, { passive: true });

      section._cleanup = function() {
        window.removeEventListener('resize', render3DPositions);
        delete section.dataset.initialized;
      };

      // Initial Render
      render3DPositions();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEgoiste3DLookbook);
  } else {
    initEgoiste3DLookbook();
  }

  document.addEventListener('shopify:section:load', initEgoiste3DLookbook);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('.e3dl-section').forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();



