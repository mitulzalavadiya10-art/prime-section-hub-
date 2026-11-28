/* Editorial Latest Stories Grid - General Script */

(function() {
  function initLatestStoriesGrid(section) {
    if (!section) return;
    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    // Support Shopify Customizer block selection animation focus
    section.addEventListener("shopify:block:select", (event) => {
      const targetCard = event.target.closest(".els-card");
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  function initAll() {
    document.querySelectorAll(".els-section").forEach(initLatestStoriesGrid);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function(e) {
    if (e.target && e.target.classList.contains("els-section")) {
      initLatestStoriesGrid(e.target);
    } else {
      initAll();
    }
  });
})();
