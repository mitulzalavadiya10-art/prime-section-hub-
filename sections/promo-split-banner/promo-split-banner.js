/* Promo Split Banner - Script */

(function() {
  function initPromoSplitBanner(slider) {
    if (!slider) return;
    if (slider.dataset.initialized === "true") return;
    slider.dataset.initialized = "true";

    const grid = slider.querySelector(".psb-grid");
    const cards = slider.querySelectorAll(".psb-card");
    const dots = slider.querySelectorAll(".psb-dot");
    if (!grid || cards.length === 0) return;

    // 1. Scroll syncing with dots
    function updateDots() {
      if (window.innerWidth >= 750) return;
      const scrollLeft = grid.scrollLeft;
      const width = grid.clientWidth || 1;
      const activeIdx = Math.round(scrollLeft / width);
      dots.forEach((dot, idx) => {
        dot.classList.toggle("active", idx === activeIdx);
      });
    }

    grid.addEventListener("scroll", updateDots, { passive: true });

    // 2. Dot clicking to scroll
    const dotHandlers = [];
    dots.forEach(dot => {
      const onDotClick = function(e) {
        const idx = parseInt(e.target.getAttribute("data-slide"));
        if (isNaN(idx)) return;
        const width = grid.clientWidth;
        grid.scrollTo({
          left: idx * width,
          behavior: "smooth"
        });
      };
      dot.addEventListener('click', onDotClick);
      dotHandlers.push({ dot, onDotClick });
    });

    // 3. Shopify Theme Editor block selection
    const onBlockSelect = (event) => {
      const targetCard = event.target.closest('.psb-card');
      if (targetCard && window.innerWidth < 750) {
        const idx = parseInt(targetCard.getAttribute('data-index'));
        if (!isNaN(idx)) {
          grid.scrollTo({
            left: idx * grid.clientWidth,
            behavior: "smooth"
          });
        }
      }
    };
    slider.addEventListener('shopify:block:select', onBlockSelect);

    slider._cleanup = function() {
      grid.removeEventListener("scroll", updateDots);
      dotHandlers.forEach(item => {
        item.dot.removeEventListener('click', item.onDotClick);
      });
      slider.removeEventListener('shopify:block:select', onBlockSelect);
      delete slider.dataset.initialized;
    };
  }

  function initAll() {
    document.querySelectorAll(".psb-slider-instance").forEach(initPromoSplitBanner);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function() {
    initAll();
  });
  document.addEventListener("shopify:section:select", function() {
    initAll();
  });
  document.addEventListener("shopify:section:unload", function(e) {
    if (e.target) {
      const slider = e.target.querySelector(".psb-slider-instance") || (e.target.classList.contains("psb-slider-instance") ? e.target : null);
      if (slider && slider._cleanup) {
        slider._cleanup();
      }
    }
  });
})();
