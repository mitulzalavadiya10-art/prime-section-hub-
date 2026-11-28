/* Dynamic Hero Slider - General Script */

(function() {
  function initHeroSlider(slider) {
    if (!slider) return;
    if (slider.dataset.initialized === "true") return;
    slider.dataset.initialized = "true";

    const wrap = slider.querySelector(".hs-slides-wrap");
    const slides = slider.querySelectorAll(".hs-slide");
    const dots = slider.querySelectorAll(".hs-dot");
    const numCurrent = slider.querySelector(".hs-num-current");
    const prevBtn = slider.querySelector('[class*="hs-prev-"]');
    const nextBtn = slider.querySelector('[class*="hs-next-"]');
    
    let currentSlide = 0;
    const totalSlides = slides.length;
    let autoplayInterval = null;
    const isFade = wrap ? (wrap.classList.contains("hs-transition-fade") || wrap.classList.contains("hs-transition-zoom")) : false;

    if (totalSlides === 0) return;

    function updateSlider() {
      slides.forEach((slide, index) => {
        const isActive = index === currentSlide;
        slide.classList.toggle("active", isActive);
        
        // Handle video playback inside slide
        const video = slide.querySelector("video");
        if (video) {
          if (isActive) {
            video.currentTime = 0;
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      });

      if (wrap && !isFade) {
        wrap.style.transform = 'translateX(-' + (currentSlide * 100) + '%)';
      }

      dots.forEach((dot, index) => {
        dot.classList.toggle("active", index === currentSlide);
      });

      if (numCurrent) {
        const displayIndex = currentSlide + 1;
        numCurrent.textContent = displayIndex < 10 ? '0' + displayIndex : displayIndex;
      }

      // Reset progress bar animation
      slider.classList.remove("is-playing");
      void slider.offsetWidth; // Trigger reflow
      slider.classList.add("is-playing");
    }

    // Initialize first slide as active
    updateSlider();

    function goToSlide(index) {
      if (totalSlides <= 1) return;
      currentSlide = (index + totalSlides) % totalSlides;
      updateSlider();
    }

    function nextSlide() {
      goToSlide(currentSlide + 1);
    }

    function prevSlide() {
      goToSlide(currentSlide - 1);
    }

    if (prevBtn) {
      prevBtn.onclick = function(e) {
        e.preventDefault();
        prevSlide();
        resetAutoplay();
      };
    }

    if (nextBtn) {
      nextBtn.onclick = function(e) {
        e.preventDefault();
        nextSlide();
        resetAutoplay();
      };
    }

    dots.forEach((dot, idx) => {
      dot.onclick = function(e) {
        e.preventDefault();
        goToSlide(idx);
        resetAutoplay();
      };
    });

    const enableAutoplay = slider.getAttribute("data-autoplay") === "true";
    const pauseOnHover = slider.getAttribute("data-pause-on-hover") === "true";
    const autoplaySpeed = parseInt(slider.getAttribute("data-autoplay-speed") || "5", 10) * 1000;

    function startAutoplay() {
      if (enableAutoplay && totalSlides > 1 && !autoplayInterval) {
        slider.classList.add("is-playing");
        slider.classList.remove("is-paused");
        autoplayInterval = setInterval(nextSlide, autoplaySpeed);
      }
    }

    function stopAutoplay() {
      if (autoplayInterval) {
        clearInterval(autoplayInterval);
        autoplayInterval = null;
      }
      slider.classList.add("is-paused");
    }

    function resetAutoplay() {
      stopAutoplay();
      startAutoplay();
    }

    startAutoplay();

    if (pauseOnHover) {
      slider.addEventListener("mouseenter", stopAutoplay);
      slider.addEventListener("mouseleave", startAutoplay);
    }

    // Touch Swipe Support
    if (wrap) {
      let startX = 0;
      let isSwiping = false;

      wrap.addEventListener("touchstart", (e) => {
        startX = e.touches[0].clientX;
        isSwiping = true;
      }, { passive: true });

      wrap.addEventListener("touchend", (e) => {
        if (!isSwiping) return;
        isSwiping = false;
        const endX = e.changedTouches[0].clientX;
        const diff = startX - endX;

        if (Math.abs(diff) > 40) {
          if (diff > 0) {
            nextSlide();
          } else {
            prevSlide();
          }
          resetAutoplay();
        }
      }, { passive: true });
    }

    // Support auto-switching slide when active slide block is selected in Shopify Theme Customizer
    slider.addEventListener('shopify:block:select', (event) => {
      const targetSlide = event.target.closest('.hs-slide');
      if (targetSlide) {
        const idx = parseInt(targetSlide.getAttribute('data-index'), 10);
        if (!isNaN(idx)) {
          stopAutoplay();
          goToSlide(idx);
        }
      }
    });

    slider.addEventListener('shopify:block:deselect', () => {
      startAutoplay();
    });

    slider._cleanup = function() {
      stopAutoplay();
      delete slider.dataset.initialized;
    };
  }

  function initAll() {
    document.querySelectorAll(".hs-slider-instance").forEach(initHeroSlider);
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
  document.addEventListener("shopify:section:unload", function() {
    document.querySelectorAll(".hs-slider-instance").forEach(function(s) {
      if (s._cleanup) s._cleanup();
    });
  });
})();
