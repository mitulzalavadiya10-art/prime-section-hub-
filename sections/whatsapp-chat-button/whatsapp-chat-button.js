/* ============================================================================
   WhatsApp Chat Button Widget — Interactive & Layout Engine
   © Copyright 2026 Prime Section Hub (Mitul Zalavadiya). All Rights Reserved.
   ============================================================================ */

document.addEventListener("DOMContentLoaded", function () {
  initWhatsAppChatWidgets();
});

// Also initialize on Shopify Theme Editor section load / select events
document.addEventListener("shopify:section:load", function (e) {
  initWhatsAppChatWidgets();
});

function initWhatsAppChatWidgets() {
  const wrappers = Array.from(document.querySelectorAll("[id^='wa-chat-wrapper-']"));
  if (wrappers.length === 0) return;

  // ── Singleton Safeguard: If multiple instances exist on DOM, destroy duplicates ──
  if (wrappers.length > 1) {
    for (let i = 1; i < wrappers.length; i++) {
      if (wrappers[i] && wrappers[i].parentNode) {
        wrappers[i].parentNode.removeChild(wrappers[i]);
      }
    }
  }

  const wrapper = wrappers[0];
  if (!wrapper) return;

  if (wrapper.dataset.initialized === 'true') return;
  wrapper.dataset.initialized = 'true';

  // Append wrapper to body if it's inside a section container (to ensure fixed positioning relative to viewport)
  const movedToBody = wrapper.parentNode && wrapper.parentNode !== document.body;
  if (movedToBody) {
    document.body.appendChild(wrapper);
  }

  const sectionId = wrapper.id.replace("wa-chat-wrapper-", "");
  const triggerBtn = document.getElementById("waTriggerBtn-" + sectionId);
  const tooltipPill = document.getElementById("waTooltipPill-" + sectionId);
  const popup = document.getElementById("waChatPopup-" + sectionId);
  const closeBtn = document.getElementById("waPopupCloseBtn-" + sectionId);
  const sendBtn = document.getElementById("waSendCtaBtn-" + sectionId);
  const inputMsg = document.getElementById("waUserMsgInput-" + sectionId);
  const timeDisplay = document.getElementById("waTimeDisplay-" + sectionId);

  if (!triggerBtn && !tooltipPill) return;

  let autoStackTimer = null;
  let observer = null;
  let resizeHandler = null;

  // Run Auto-Stack Collision Avoidance Engine (unless merchant explicitly disabled it)
  if (wrapper.dataset.autoStack !== "false") {
    let ticking = false;
    const runAutoStack = function() {
      if (!ticking) {
        window.requestAnimationFrame(function() {
          autoStackAboveOtherWidgets(wrapper);
          ticking = false;
        });
        ticking = true;
      }
    };

    runAutoStack();
    setTimeout(runAutoStack, 400);

    // Dynamic Observer: Re-check when user clicks any close/toggle buttons
    document.addEventListener("click", function () {
      setTimeout(runAutoStack, 50);
    });

    // Window Resize observer
    resizeHandler = runAutoStack;
    window.addEventListener("resize", resizeHandler, { passive: true });

    // Safety checks with bounded frequency
    autoStackTimer = setInterval(runAutoStack, 3000);
  }

  // Set real-time timestamp display
  if (timeDisplay) {
    const now = new Date();
    timeDisplay.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  // Auto-open Popup Delay
  const autoOpenSec = parseInt(wrapper.dataset.autoOpenDelay || "0", 10);
  if (autoOpenSec > 0 && popup) {
    const storageKey = "wa_dismissed_" + sectionId;
    if (!sessionStorage.getItem(storageKey)) {
      setTimeout(function () {
        if (!popup.classList.contains("wa-popup-open")) {
          openPopup();
        }
      }, autoOpenSec * 1000);
    }
  }

  const handleTriggerAction = function (e) {
    e.stopPropagation();
    if (popup) {
      const isOpened = popup.classList.contains("wa-popup-open");
      if (isOpened) {
        closePopup();
      } else {
        openPopup();
      }
    } else {
      launchWhatsApp();
    }
  };

  // Toggle Popup or Direct Chat on button or pill click
  if (triggerBtn) {
    triggerBtn.addEventListener("click", handleTriggerAction);
  }
  if (tooltipPill) {
    tooltipPill.addEventListener("click", handleTriggerAction);
  }

  // Close Button Event
  if (closeBtn) {
    closeBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      closePopup();
      sessionStorage.setItem("wa_dismissed_" + sectionId, "true");
    });
  }

  // Send CTA Button Event
  if (sendBtn) {
    sendBtn.addEventListener("click", function (e) {
      e.preventDefault();
      launchWhatsApp();
    });
  }

  // Input Enter Key Event
  if (inputMsg) {
    inputMsg.addEventListener("keypress", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        launchWhatsApp();
      }
    });
  }

  // Close on outside click
  document.addEventListener("click", function (e) {
    if (popup && popup.classList.contains("wa-popup-open")) {
      if (!wrapper.contains(e.target)) {
        closePopup();
      }
    }
  });

  function openPopup() {
    if (!popup) return;
    popup.classList.add("wa-popup-open");
    popup.setAttribute("aria-hidden", "false");
    // Remove red dot badge when opened
    const badge = wrapper.querySelector(".wa-red-dot-badge");
    if (badge) {
      badge.style.display = "none";
    }
  }

  function closePopup() {
    if (!popup) return;
    popup.classList.remove("wa-popup-open");
    popup.setAttribute("aria-hidden", "true");
  }

  function launchWhatsApp() {
    const phoneInput = wrapper.dataset.phone || "15551234567";
    let userMsg = inputMsg ? inputMsg.value.trim() : "";
    if (!userMsg) {
      userMsg = "Hi! I have a question about products on your website.";
    }

    // Clean phone number (strip non-digits)
    let cleanPhone = phoneInput.replace(/[^0-9]/g, "");
    if (!cleanPhone) {
      cleanPhone = "15551234567";
    }

    const encodedMsg = encodeURIComponent(userMsg);
    const waUrl = "https://wa.me/" + cleanPhone + "?text=" + encodedMsg;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  wrapper._cleanup = function() {
    if (autoStackTimer) clearInterval(autoStackTimer);
    if (resizeHandler) window.removeEventListener("resize", resizeHandler);
    if (movedToBody && wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
    wrapper.dataset.initialized = 'false';
  };
}

document.addEventListener("shopify:section:unload", function(e) {
  const bodyWrappers = document.querySelectorAll("[id^='wa-chat-wrapper-']");
  bodyWrappers.forEach(function(w) {
    if (w._cleanup) w._cleanup();
  });
});

/**
 * Smart Collision & Dynamic Un-stacking Engine:
 * Detects if another floating widget (e.g. Floating Mini Reel, Chatbot, Sticky Button) is in the same corner.
 * If VISIBLE: Shifts WhatsApp Chat button smoothly ABOVE it.
 * If CLOSED / HIDDEN: Automatically resets WhatsApp Chat back DOWN to its default bottom position.
 */
function autoStackAboveOtherWidgets(wrapper) {
  if (!wrapper) return;
  const position = wrapper.dataset.position || "bottom-right";
  
  // Select potential overlapping floating elements (Reel widgets, Chatbots, Sticky buttons)
  const selector = ".fmr-widget-box, [id*='fmrWidgetBox'], [id*='dummy-chat'], iframe[src*='tawk'], [id*='tawk'], [id*='gorgias-chat'], .shopify-chat, [class*='sticky-cart-btn']";
  const candidates = document.querySelectorAll(selector);
  
  let maxObstacleBottomHeight = 0;
  
  candidates.forEach(function (el) {
    if (!el || el === wrapper || wrapper.contains(el)) return;
    
    // Check if candidate element is rendered and visible on screen
    if (el.classList.contains("fmr-hidden") || el.classList.contains("hidden") || el.hasAttribute("hidden")) return;
    
    const computedStyle = window.getComputedStyle(el);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.opacity === "0") return;
    
    const rect = el.getBoundingClientRect();
    if (rect.height < 30 || rect.width < 30) return;
    if (rect.bottom <= 0 || rect.right <= 0) return; // Off-screen
    
    const winWidth = window.innerWidth;
    const winHeight = window.innerHeight;
    
    // Check if element is floating near bottom
    const isNearBottom = rect.bottom >= winHeight - 400;
    if (!isNearBottom) return;

    let isSameCorner = false;
    if (position === "bottom-right") {
      isSameCorner = rect.right >= winWidth - 380;
    } else if (position === "bottom-left") {
      isSameCorner = rect.left <= 380;
    }
    
    if (isSameCorner) {
      const topOffsetFromBottom = winHeight - rect.top;
      if (topOffsetFromBottom > maxObstacleBottomHeight) {
        maxObstacleBottomHeight = topOffsetFromBottom;
      }
    }
  });

  if (maxObstacleBottomHeight > 0) {
    // Offset WhatsApp widget smoothly above the floating Reel/Widget
    const newOffsetY = maxObstacleBottomHeight + 14;
    if (window.innerWidth <= 768) {
      wrapper.style.setProperty("--wa-mobile-offset-y", newOffsetY + "px");
    } else {
      wrapper.style.setProperty("--wa-offset-y", newOffsetY + "px");
    }
  } else {
    // Reset to default bottom position when obstacle is closed/hidden!
    wrapper.style.removeProperty("--wa-offset-y");
    wrapper.style.removeProperty("--wa-mobile-offset-y");
  }
}
