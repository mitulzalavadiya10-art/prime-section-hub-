(function () {
  'use strict';

  function initEgoisteFloatingSpotlight() {
    const cards = document.querySelectorAll('[data-edfs-card]');

    cards.forEach((card) => {
      if (card.dataset.initialized === 'true') return;
      card.dataset.initialized = 'true';

      const floatEl = card.querySelector('[data-edfs-float]');
      if (!floatEl) return;

      let rect = card.getBoundingClientRect();
      let targetX = rect.width / 2;
      let targetY = rect.height / 2;
      let currentX = targetX;
      let currentY = targetY;
      let isHovered = false;
      let animationFrameId = null;

      function updatePosition() {
        if (!isHovered) return;

        // Smooth lerp physics
        currentX += (targetX - currentX) * 0.18;
        currentY += (targetY - currentY) * 0.18;

        floatEl.style.left = currentX + 'px';
        floatEl.style.top = currentY + 'px';

        animationFrameId = requestAnimationFrame(updatePosition);
      }

      card.addEventListener('mouseenter', (e) => {
        rect = card.getBoundingClientRect();
        targetX = e.clientX - rect.left;
        targetY = e.clientY - rect.top;
        isHovered = true;
        card.classList.add('edfs-is-hovered');

        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        animationFrameId = requestAnimationFrame(updatePosition);
      });

      card.addEventListener('mousemove', (e) => {
        targetX = e.clientX - rect.left;
        targetY = e.clientY - rect.top;
      });

      card.addEventListener('mouseleave', () => {
        isHovered = false;
        card.classList.remove('edfs-is-hovered');
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
      });

      const onResize = () => {
        rect = card.getBoundingClientRect();
      };
      window.addEventListener('resize', onResize, { passive: true });

      card._cleanup = () => {
        window.removeEventListener('resize', onResize);
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        delete card.dataset.initialized;
      };
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEgoisteFloatingSpotlight);
  } else {
    initEgoisteFloatingSpotlight();
  }

  document.addEventListener('shopify:section:load', initEgoisteFloatingSpotlight);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('[data-edfs-card]').forEach(function(c) {
      if (c._cleanup) c._cleanup();
    });
  });
})();
