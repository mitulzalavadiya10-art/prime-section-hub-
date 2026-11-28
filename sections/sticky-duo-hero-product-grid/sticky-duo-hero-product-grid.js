/* Sticky Layered Hero & Product Showcase JavaScript */
(function () {
  function initStickyDuoHero(section) {
    if (!section || section.dataset.sdhInitialized === 'true') return;
    section.dataset.sdhInitialized = 'true';

    const heroCard = section.querySelector('.sdh-hero-card');
    const overlayImg = section.querySelector('.sdh-overlay-img-wrap');

    // Hover parallax interaction on hero card
    if (heroCard && overlayImg) {
      let isHovered = false;

      const onMouseEnter = function () {
        isHovered = true;
      };

      const onMouseMove = function (e) {
        if (!isHovered) return;
        const rect = heroCard.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        const moveX = (x / rect.width) * 10;
        const moveY = (y / rect.height) * 10;
        overlayImg.style.transform = `translate(calc(-50% + ${moveX}px), calc(-50% + ${moveY}px)) scale(1.02)`;
      };

      const onMouseLeave = function () {
        isHovered = false;
        overlayImg.style.transform = 'translate(-50%, -50%) scale(1)';
      };

      heroCard.addEventListener('mouseenter', onMouseEnter);
      heroCard.addEventListener('mousemove', onMouseMove);
      heroCard.addEventListener('mouseleave', onMouseLeave);

      section._cleanup = function () {
        heroCard.removeEventListener('mouseenter', onMouseEnter);
        heroCard.removeEventListener('mousemove', onMouseMove);
        heroCard.removeEventListener('mouseleave', onMouseLeave);
        overlayImg.style.transform = '';
        delete section.dataset.sdhInitialized;
      };
    } else {
      section._cleanup = function () {
        delete section.dataset.sdhInitialized;
      };
    }
  }

  function loadAllSections() {
    document.querySelectorAll('.sdh-section').forEach(initStickyDuoHero);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const sdh = e.target.querySelector('.sdh-section') || (e.target.classList.contains('sdh-section') ? e.target : null);
      if (sdh) {
        if (sdh._cleanup) sdh._cleanup();
        initStickyDuoHero(sdh);
      }
    }
  });

  document.addEventListener('shopify:section:select', function (e) {
    if (e.target) {
      const sdh = e.target.querySelector('.sdh-section') || (e.target.classList.contains('sdh-section') ? e.target : null);
      if (sdh) initStickyDuoHero(sdh);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const sdh = e.target.querySelector('.sdh-section') || (e.target.classList.contains('sdh-section') ? e.target : null);
      if (sdh && sdh._cleanup) {
        sdh._cleanup();
      }
    }
  });
})();
