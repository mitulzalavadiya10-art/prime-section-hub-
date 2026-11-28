/* Editorial Review Card Showcase - General Script */

(function() {
  function initReviewCardSlider(section) {
    if (!section) return;
    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    const slides = section.querySelectorAll(".erc-slide");
    const dots = section.querySelectorAll(".erc-dot");
    const totalSlides = slides.length;
    let currentSlide = 0;
    let autoplayInterval = null;

    if (totalSlides <= 1) return;

    function goToSlide(index) {
      currentSlide = (index + totalSlides) % totalSlides;
      slides.forEach((slide, idx) => {
        slide.classList.toggle("active", idx === currentSlide);
      });
      dots.forEach((dot, idx) => {
        dot.classList.toggle("active", idx === currentSlide);
      });
    }

    function nextSlide() {
      goToSlide(currentSlide + 1);
    }

    dots.forEach((dot, idx) => {
      dot.addEventListener("click", (e) => {
        e.preventDefault();
        goToSlide(idx);
        resetAutoplay();
      });
    });

    const enableAutoplay = section.getAttribute("data-autoplay") === "true";
    const autoplaySpeed = parseInt(section.getAttribute("data-autoplay-speed") || "5", 10) * 1000;

    function startAutoplay() {
      if (enableAutoplay && totalSlides > 1 && !autoplayInterval) {
        autoplayInterval = setInterval(nextSlide, autoplaySpeed);
      }
    }

    function stopAutoplay() {
      if (autoplayInterval) {
        clearInterval(autoplayInterval);
        autoplayInterval = null;
      }
    }

    function resetAutoplay() {
      stopAutoplay();
      startAutoplay();
    }

    startAutoplay();

    section.addEventListener("mouseenter", stopAutoplay);
    section.addEventListener("mouseleave", startAutoplay);

    // Support Shopify Theme Customizer block selection
    section.addEventListener("shopify:block:select", (event) => {
      const targetSlide = event.target.closest(".erc-slide");
      if (targetSlide) {
        const idx = parseInt(targetSlide.getAttribute("data-index"), 10);
        if (!isNaN(idx)) {
          stopAutoplay();
          goToSlide(idx);
        }
      }
    });

    section.addEventListener("shopify:block:deselect", () => {
      startAutoplay();
    });

    section._cleanup = function() {
      stopAutoplay();
      delete section.dataset.initialized;
    };
  }

  function initAll() {
    document.querySelectorAll(".erc-section").forEach(initReviewCardSlider);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function(e) {
    if (e.target && e.target.classList.contains("erc-section")) {
      initReviewCardSlider(e.target);
    } else {
      initAll();
    }
  });

  document.addEventListener("shopify:section:unload", function() {
    document.querySelectorAll(".erc-section").forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
