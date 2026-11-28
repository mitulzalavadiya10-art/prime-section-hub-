/* Editorial Craft Spotlight - General Script */

(function() {
  function initCraftSpotlight(section) {
    if (!section) return;
    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    const stampSvg = section.querySelector(".ecs-stamp-svg");
    if (stampSvg) {
      // Pause rotation on hover if desired or keep smooth continuous spin
      section.addEventListener("mouseenter", () => {
        stampSvg.style.animationPlayState = "paused";
      });
      section.addEventListener("mouseleave", () => {
        stampSvg.style.animationPlayState = "running";
      });
    }
  }

  function initAll() {
    document.querySelectorAll(".ecs-section").forEach(initCraftSpotlight);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function(e) {
    if (e.target && e.target.classList.contains("ecs-section")) {
      initCraftSpotlight(e.target);
    } else {
      initAll();
    }
  });
})();
