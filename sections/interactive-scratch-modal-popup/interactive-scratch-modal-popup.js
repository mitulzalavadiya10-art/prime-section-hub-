(function() {
  function initScratchModalPopup(container) {
    if (!container) return;
    const sectionId = container.getAttribute("data-popup-id");
    if (!sectionId) return;

    const overlay = container.querySelector(".ism-overlay");
    const closeBtn = container.querySelector(".ism-close-btn");
    const skipBtn = container.querySelector(".ism-skip-btn");
    const canvas = container.querySelector(".ism-scratch-canvas");
    const stateScratch = container.querySelector(".ism-state-scratch");
    const stateForm = container.querySelector(".ism-state-form");
    const stateSuccess = container.querySelector(".ism-state-success");
    const form = container.querySelector("form");
    const copyBtn = container.querySelector(".ism-copy-icon-btn");
    const copyText = container.querySelector(".ism-copy-subtext");
    const couponCode = container.querySelector(".ism-coupon-code");
    const continueBtn = container.querySelector(".ism-continue-btn");
    const titleEl = container.querySelector(".ism-title");
    const subEl = container.querySelector(".ism-subtitle");

    // Multi-Image State Elements
    const mediaScratch = container.querySelector("#ISM-MediaScratch-" + sectionId);
    const mediaForm = container.querySelector("#ISM-MediaForm-" + sectionId);
    const mediaSuccess = container.querySelector("#ISM-MediaSuccess-" + sectionId);

    // Shopify Theme Editor DesignMode Detection
    const isDesignMode = typeof window !== "undefined" && window.Shopify && Boolean(window.Shopify.designMode);

    const delay = parseInt(container.getAttribute("data-delay") || "5", 10) * 1000;
    const triggerType = container.getAttribute("data-trigger-type") || "delay";
    const scrollThreshold = parseFloat(container.getAttribute("data-scroll-threshold") || "0.5");
    const cookieDays = parseInt(container.getAttribute("data-cookie-days") || "7", 10);
    const presetMode = container.getAttribute("data-preset-mode") || "design_1";
    const foilStyle = container.getAttribute("data-foil-style") || "rose_gold";
    const foilText = container.getAttribute("data-foil-text") || "Scratch here";
    const customFoilColor = container.getAttribute("data-custom-foil") || "#d4ceaa";
    const cookieKey = "ism_closed_" + sectionId;

    let canvasInited = false;
    let ctx = null;
    let isDrawing = false;
    let isCleared = false;
    let lastPos = null;

    function isExpiredCookie() {
      const savedTime = localStorage.getItem(cookieKey);
      if (!savedTime) return true;
      if (cookieDays === 0) return true;
      const now = new Date().getTime();
      const elapsedDays = (now - parseInt(savedTime, 10)) / (1000 * 60 * 60 * 24);
      return elapsedDays > cookieDays;
    }

    function showPopup() {
      if (!isDesignMode && !isExpiredCookie()) return;
      container.classList.remove("ism-closing");
      container.classList.add("ism-active");

      // Initialize canvas when modal becomes visible
      if (canvas && (presetMode === "design_1" || presetMode === "design_2") && !canvasInited) {
        setTimeout(initCanvas, 50);
      }
    }

    function hidePopup() {
      container.classList.add("ism-closing");
      setTimeout(function() {
        container.classList.remove("ism-active");
        container.classList.remove("ism-closing");
      }, 350);

      if (!isDesignMode) {
        localStorage.setItem(cookieKey, new Date().getTime().toString());
      }
    }

    // Trigger Execution Logic
    if (isDesignMode) {
      showPopup();
      if (document.addEventListener) {
        document.addEventListener("shopify:section:select", function(e) {
          if (e.detail && e.detail.sectionId === sectionId) showPopup();
        });
        document.addEventListener("shopify:section:deselect", function(e) {
          if (e.detail && e.detail.sectionId === sectionId) hidePopup();
        });
        document.addEventListener("shopify:section:load", function(e) {
          if (e.detail && e.detail.sectionId === sectionId) {
            canvasInited = false;
            showPopup();
          }
        });
      }
    } else {
      // Live Storefront execution (Strictly obeys popup_delay, trigger_type, device visibility)
      if (triggerType === "immediate") {
        showPopup();
      } else if (triggerType === "exit_intent") {
        let handleExit = function(e) {
          if (e.clientY <= 10) {
            showPopup();
            document.removeEventListener("mouseleave", handleExit);
          }
        };
        document.addEventListener("mouseleave", handleExit);
        container._exitHandler = handleExit;
      } else if (triggerType === "scroll_depth") {
        let handleScroll = function() {
          const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
          if (totalHeight > 0 && (window.scrollY / totalHeight) >= scrollThreshold) {
            showPopup();
            window.removeEventListener("scroll", handleScroll);
          }
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        container._scrollHandler = handleScroll;
      } else {
        // Time Delay Mode (e.g. 95 seconds)
        let timer = setTimeout(showPopup, delay);
        container._delayTimer = timer;
      }
    }

    container._cleanup = function() {
      if (container._scrollHandler) window.removeEventListener("scroll", container._scrollHandler);
      if (container._exitHandler) document.removeEventListener("mouseleave", container._exitHandler);
      if (container._delayTimer) clearTimeout(container._delayTimer);
      container.classList.remove("ism-active");
    };

    // Close Buttons
    if (closeBtn) closeBtn.addEventListener("click", function(e) { e.preventDefault(); hidePopup(); });
    if (overlay) overlay.addEventListener("click", function(e) { e.preventDefault(); hidePopup(); });
    if (skipBtn) skipBtn.addEventListener("click", function(e) { e.preventDefault(); hidePopup(); });
    if (continueBtn) continueBtn.addEventListener("click", function(e) { e.preventDefault(); hidePopup(); });

    // Dynamic Foil Canvas Engine
    function initCanvas() {
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      const parent = canvas.parentNode;
      const rect = parent.getBoundingClientRect();

      const width = rect.width > 0 ? rect.width : 300;
      const height = rect.height > 0 ? rect.height : 170;

      canvas.width = width;
      canvas.height = height;

      if (presetMode === "design_2" || foilStyle === "warm_sand") {
        ctx.fillStyle = customFoilColor || "#d4ceaa";
        ctx.fillRect(0, 0, width, height);

        ctx.font = "bold 15px sans-serif";
        ctx.fillStyle = "rgba(110, 100, 70, 0.55)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(foilText.toUpperCase() || "SCRATCH HERE", width / 2, height / 2);
      } else if (foilStyle === "silver_chrome") {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#e2e8f0');
        grad.addColorStop(0.3, '#cbd5e1');
        grad.addColorStop(0.6, '#f8fafc');
        grad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        ctx.font = "bold italic 22px Georgia, serif";
        ctx.fillStyle = "rgba(71, 85, 105, 0.65)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(foilText || "Scratch here", width / 2, height / 2);
      } else if (foilStyle === "custom_color") {
        ctx.fillStyle = customFoilColor || "#d4ceaa";
        ctx.fillRect(0, 0, width, height);

        ctx.font = "bold 16px sans-serif";
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(foilText || "Scratch here", width / 2, height / 2);
      } else {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#e0a98b');
        grad.addColorStop(0.3, '#f7d0b5');
        grad.addColorStop(0.6, '#c88665');
        grad.addColorStop(1, '#e0a98b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        ctx.font = "italic 26px Georgia, serif";
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(foilText || "Scratch here", width / 2, height / 2);
      }

      canvasInited = true;
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      let clientX = e.clientX;
      let clientY = e.clientY;
      if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      }
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    }

    function scratch(e) {
      if (!isDrawing || isCleared || !ctx) return;
      if (e.type === 'touchmove') e.preventDefault();

      const pos = getPos(e);
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 40;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      if (lastPos) {
        ctx.moveTo(lastPos.x, lastPos.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      } else {
        ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      lastPos = pos;
      checkThreshold();
    }

    function checkThreshold() {
      if (isCleared || !ctx) return;
      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let clearCount = 0;
        for (let i = 3; i < imgData.data.length; i += 16) {
          if (imgData.data[i] === 0) clearCount++;
        }
        const ratio = clearCount / (imgData.data.length / 16);
        if (ratio > 0.28) {
          isCleared = true;
          canvas.style.transition = "opacity 0.4s ease";
          canvas.style.opacity = "0";
          setTimeout(revealFormState, 350);
        }
      } catch (_) {}
    }

    if (canvas && (presetMode === "design_1" || presetMode === "design_2")) {
      canvas.addEventListener("mousedown", (e) => { isDrawing = true; lastPos = getPos(e); scratch(e); });
      canvas.addEventListener("mousemove", scratch);
      canvas.addEventListener("mouseup", () => { isDrawing = false; lastPos = null; });
      canvas.addEventListener("mouseleave", () => { isDrawing = false; lastPos = null; });

      canvas.addEventListener("touchstart", (e) => { isDrawing = true; lastPos = getPos(e); scratch(e); });
      canvas.addEventListener("touchmove", scratch, { passive: false });
      canvas.addEventListener("touchend", () => { isDrawing = false; lastPos = null; });
    }

    // State Transition: Scratch -> Form
    function revealFormState() {
      if (stateScratch) stateScratch.classList.add("ism-hidden-state");
      if (titleEl) titleEl.innerText = `{{ section.settings.form_title | default: "You've Got 40% OFF!" }}`;
      if (subEl) subEl.innerText = "";
      if (stateForm) stateForm.classList.add("ism-active-state");

      // Multi-Image Transition: Scratch -> Form
      if (mediaForm) {
        if (mediaScratch) mediaScratch.classList.replace("ism-media-active", "ism-media-hidden");
        mediaForm.classList.replace("ism-media-hidden", "ism-media-active");
      }
    }

    // State Transition: Form -> Success Coupon Reveal
    if (form) {
      form.addEventListener("submit", function(e) {
        e.preventDefault();
        if (stateForm) stateForm.classList.remove("ism-active-state");
        if (titleEl) titleEl.innerText = `{{ section.settings.success_title | default: "You're In!" }}`;
        if (subEl) subEl.innerText = `{{ section.settings.success_subtitle | default: "Enjoy your exclusive discount:" }}`;
        if (stateSuccess) stateSuccess.classList.add("ism-active-state");

        // Multi-Image Transition: Form -> Success Coupon Reveal
        if (mediaSuccess) {
          if (mediaForm) mediaForm.classList.replace("ism-media-active", "ism-media-hidden");
          if (mediaScratch) mediaScratch.classList.replace("ism-media-active", "ism-media-hidden");
          mediaSuccess.classList.replace("ism-media-hidden", "ism-media-active");
        }
      });
    }

    if (copyBtn && couponCode) {
      copyBtn.addEventListener("click", function(e) {
        e.preventDefault();
        const textToCopy = couponCode.innerText.trim();
        navigator.clipboard.writeText(textToCopy).then(function() {
          if (copyText) copyText.innerText = "Copied to clipboard! ✓";
          setTimeout(function() {
            if (copyText) copyText.innerText = "Tap to copy";
          }, 2500);
        });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function() {
    document.querySelectorAll(".ism-popup-root").forEach(initScratchModalPopup);
  });

  document.addEventListener("shopify:section:unload", function() {
    document.querySelectorAll(".ism-popup-root").forEach(function(c) {
      if (c._cleanup) c._cleanup();
    });
  });
})();
