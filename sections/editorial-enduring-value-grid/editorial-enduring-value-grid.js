/* Editorial Enduring Value Grid - General Script */

(function() {
  function initEnduringValueGrid(section) {
    if (!section) return;
    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    // Support Shopify Customizer block selection animation focus
    section.addEventListener("shopify:block:select", (event) => {
      const targetCard = event.target.closest(".eev-card");
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  function initAll() {
    document.querySelectorAll(".eev-section").forEach(initEnduringValueGrid);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function(e) {
    if (e.target && e.target.classList.contains("eev-section")) {
      initEnduringValueGrid(e.target);
    } else {
      initAll();
    }
  });
})();
