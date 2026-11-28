/**
 * Rotating Dial Hero — Interactive Revolving Dial Controller
 * Smooth continuous 60fps rotation, interactive pointer drag/swipe,
 * hover pause, tap vs swipe discrimination, and Shopify Theme Editor lifecycle safety.
 */

(function () {
  "use strict";

  function initRotatingDialSection(sectionRoot) {
    if (!sectionRoot || sectionRoot.dataset.rdhInitialized === "true") {
      return;
    }
    sectionRoot.dataset.rdhInitialized = "true";

    const viewport = sectionRoot.querySelector("[data-rdh-viewport]");
    const wheel = sectionRoot.querySelector("[data-rdh-wheel]");
    if (!viewport || !wheel) return;

    // Configuration from dataset
    const speedSeconds = parseFloat(viewport.dataset.speed) || 36;
    const direction = viewport.dataset.direction === "clockwise" ? 1 : -1;
    const pauseOnHover = viewport.dataset.pauseHover === "true";
    const allowDrag = viewport.dataset.allowDrag === "true";

    let currentAngle = 0;
    let isHovered = false;
    let isDragging = false;
    let dragStartPointerAngle = 0;
    let lastDragPointerAngle = 0;
    let totalDragDistance = 0;
    let dragVelocity = 0;
    let animFrameId = null;
    let lastTimestamp = performance.now();
    let justDragged = false;
    let justDraggedTimer = null;

    // Base angular speed in degrees per millisecond (e.g. 360 / (36 * 1000) = 0.01 deg/ms)
    const baseSpeedPerMs = (360 / (speedSeconds * 1000)) * direction;

    function renderWheel(angle) {
      wheel.style.transform = `translate(-50%) rotate(${angle}deg)`;
    }

    function getWheelCenter() {
      const rect = wheel.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }

    function getPointerAngle(e) {
      const center = getWheelCenter();
      const touch = (e.touches && e.touches.length > 0)
        ? e.touches[0]
        : (e.changedTouches && e.changedTouches.length > 0 ? e.changedTouches[0] : e);

      const clientX = touch.clientX;
      const clientY = touch.clientY;
      const rad = Math.atan2(clientY - center.y, clientX - center.x);
      return rad * (180 / Math.PI);
    }

    // ------------------------------------------------------------------------
    // Animation Loop (60fps requestAnimationFrame)
    // ------------------------------------------------------------------------
    function tick(now) {
      const delta = Math.min(now - lastTimestamp, 100); // Guard against background tab delay spikes
      lastTimestamp = now;

      if (!isDragging) {
        if (Math.abs(dragVelocity) > 0.005) {
          // Inertia damping after drag release
          currentAngle += dragVelocity * delta;
          dragVelocity *= 0.94; // friction
        } else if (!isHovered) {
          // Normal auto-rotation
          currentAngle += baseSpeedPerMs * delta;
        }

        // Keep angle within [-360, 360]
        if (currentAngle >= 360) currentAngle -= 360;
        if (currentAngle <= -360) currentAngle += 360;

        renderWheel(currentAngle);
      }

      animFrameId = requestAnimationFrame(tick);
    }

    animFrameId = requestAnimationFrame(tick);

    // ------------------------------------------------------------------------
    // Hover Interaction (Desktop)
    // ------------------------------------------------------------------------
    function onMouseEnter() {
      if (pauseOnHover) isHovered = true;
    }

    function onMouseLeave() {
      if (pauseOnHover) isHovered = false;
    }

    viewport.addEventListener("mouseenter", onMouseEnter);
    viewport.addEventListener("mouseleave", onMouseLeave);

    // ------------------------------------------------------------------------
    // Drag / Touch Swipe Interaction (Desktop & Mobile)
    // ------------------------------------------------------------------------
    function onPointerDown(e) {
      if (!allowDrag) return;

      isDragging = true;
      viewport.classList.add("is-dragging");
      dragVelocity = 0;
      totalDragDistance = 0;
      dragStartPointerAngle = getPointerAngle(e);
      lastDragPointerAngle = dragStartPointerAngle;

      window.addEventListener("mousemove", onPointerMove);
      window.addEventListener("mouseup", onPointerUp);
      window.addEventListener("touchmove", onPointerMove, { passive: false });
      window.addEventListener("touchend", onPointerUp);
      window.addEventListener("touchcancel", onPointerUp);
    }

    function onPointerMove(e) {
      if (!isDragging) return;

      const pAngle = getPointerAngle(e);
      let angleDiff = pAngle - lastDragPointerAngle;

      // Handle radian wrap-around (-180 to 180)
      if (angleDiff > 180) angleDiff -= 360;
      if (angleDiff < -180) angleDiff += 360;

      totalDragDistance += Math.abs(angleDiff);

      // Prevent native vertical scroll when purposefully spinning dial
      if (totalDragDistance > 3 && e.cancelable && e.type === "touchmove") {
        e.preventDefault();
      }

      dragVelocity = angleDiff / 16.6; // instantaneous angular velocity
      lastDragPointerAngle = pAngle;

      currentAngle += angleDiff;
      renderWheel(currentAngle);
    }

    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
      viewport.classList.remove("is-dragging");

      if (totalDragDistance > 4) {
        justDragged = true;
        clearTimeout(justDraggedTimer);
        justDraggedTimer = setTimeout(function () {
          justDragged = false;
        }, 250);
      }

      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mouseup", onPointerUp);
      window.removeEventListener("touchmove", onPointerMove);
      window.removeEventListener("touchend", onPointerUp);
      window.removeEventListener("touchcancel", onPointerUp);
    }

    // Intercept clicks if user was swiping/dragging rather than intentionally clicking
    viewport.addEventListener(
      "click",
      function (e) {
        if (justDragged) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    if (allowDrag) {
      viewport.addEventListener("mousedown", onPointerDown);
      viewport.addEventListener("touchstart", onPointerDown, { passive: true });
    }

    // ------------------------------------------------------------------------
    // Cleanup on Shopify Section Unload
    // ------------------------------------------------------------------------
    function cleanup() {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      clearTimeout(justDraggedTimer);
      viewport.removeEventListener("mouseenter", onMouseEnter);
      viewport.removeEventListener("mouseleave", onMouseLeave);
      if (allowDrag) {
        viewport.removeEventListener("mousedown", onPointerDown);
        viewport.removeEventListener("touchstart", onPointerDown);
      }
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mouseup", onPointerUp);
      window.removeEventListener("touchmove", onPointerMove);
      window.removeEventListener("touchend", onPointerUp);
      window.removeEventListener("touchcancel", onPointerUp);
      sectionRoot.dataset.rdhInitialized = "false";
    }

    document.addEventListener("shopify:section:unload", function (e) {
      if (e.target && e.target.contains(sectionRoot)) {
        cleanup();
      }
    });

    document.addEventListener("shopify:section:select", function (e) {
      if (e.target && e.target.contains(sectionRoot)) {
        isHovered = false;
      }
    });
  }

  // Auto-init on page load and Shopify Theme Editor events
  function initAll() {
    document.querySelectorAll(".rdh-section-root").forEach(initRotatingDialSection);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function (e) {
    const root = e.target.querySelector(".rdh-section-root");
    if (root) {
      initRotatingDialSection(root);
    }
  });
})();
