/**
 * Sticky Scroll Lookbook — Interactive 60fps Controller
 * Supports 4 distinct high-converting editorial animation modes:
 * - Style 1: Stacked Deck (Overlapping 3D Cards)
 * - Style 2: 3D Focal Zoom (Continuous Vertical Flow)
 * - Style 3: Horizontal Runway (Kinetic Lateral Slide)
 * - Style 4: 3D Flip & Turn (Editorial Page Reveal)
 * Synchronized counter, interactive thumbnail dock navigation, and Shopify Theme Editor lifecycle safety.
 */

(function () {
  "use strict";

  function initStickyLookbook(sectionRoot) {
    if (!sectionRoot || sectionRoot.dataset.sslInitialized === "true") {
      return;
    }
    sectionRoot.dataset.sslInitialized = "true";

    const cards = Array.from(sectionRoot.querySelectorAll("[data-ssl-card]"));
    const counterNum = sectionRoot.querySelector("[data-ssl-counter-num]");
    const thumbBtns = Array.from(sectionRoot.querySelectorAll("[data-ssl-thumb-idx]"));
    const stage = sectionRoot.querySelector("[data-ssl-stage]");
    const deck = sectionRoot.querySelector("[data-ssl-deck]");
    const animStyle = sectionRoot.dataset.sslAnim || "stack";

    if (!cards.length) return;

    let isTicking = false;
    let currentActiveIdx = -1;
    let counterTimer = null;

    function padZero(num) {
      return num < 10 ? "0" + num : String(num);
    }

    function renderCards() {
      const rect = sectionRoot.getBoundingClientRect();
      const vh = window.innerHeight;
      const totalCards = cards.length;
      if (totalCards <= 1) return;

      const stageOffsetTop = stage ? parseFloat(window.getComputedStyle(stage).top) || 0 : 0;
      const maxScroll = sectionRoot.offsetHeight - vh;
      if (maxScroll <= 0) return;

      // Scroll progress through the section: 0.0 at pinning point, 1.0 at bottom
      const rawProgress = (stageOffsetTop - rect.top) / maxScroll;
      const progress = Math.max(0, Math.min(1, rawProgress));

      const segment = 1 / (totalCards - 1);
      const floatIndex = progress * (totalCards - 1);
      const activeIdx = Math.max(0, Math.min(totalCards - 1, Math.round(floatIndex)));

      if (animStyle === "scroll") {
        // ══════════════════════════════════════════════════════════════════════
        // Style 2: 3D Focal-Zoom Continuous Vertical Scroll Stream
        // ══════════════════════════════════════════════════════════════════════
        if (deck && cards.length > 0) {
          const firstCardH = cards[0].offsetHeight || 540;
          const gap = parseFloat(window.getComputedStyle(deck).gap) || 36;
          const cardStep = firstCardH + gap;
          const totalOffset = (totalCards - 1) * cardStep;

          // Shift deck smoothly: Card 0 is centered at progress 0, Card N-1 at progress 1.0
          const translateY = -(firstCardH / 2 + progress * totalOffset);
          deck.style.transform = "translate3d(-50%, " + translateY.toFixed(2) + "px, 0)";

          // Dynamic 3D depth, focal scaling & dimming for every card
          cards.forEach(function (card, idx) {
            const dist = floatIndex - idx; // 0 when active in center, >0 when scrolled above, <0 when below
            const absDist = Math.abs(dist);

            // Scale: 1.02 in center, smoothly shrinking to 0.86 as it moves away into distance
            const scale = Math.max(0.84, 1.02 - Math.min(0.18, absDist * 0.15));

            // Perspective tilt: subtle rotation based on distance from focal center
            const tilt = Math.max(-7, Math.min(7, -dist * 5));

            // Brightness & Opacity: focal card is 100% bright, background cards subtly dim
            const brightness = Math.max(0.70, 1.0 - Math.min(0.30, absDist * 0.22));
            const opacity = Math.max(0.40, 1.0 - Math.min(0.60, absDist * 0.35));

            // Z-index: center card is physically in front, outer cards layer behind
            const zIndex = Math.max(1, 50 - Math.round(absDist * 10));

            card.style.transform = "scale(" + scale.toFixed(3) + ") rotateX(" + tilt.toFixed(2) + "deg)";
            card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
            card.style.opacity = opacity.toFixed(3);
            card.style.zIndex = String(zIndex);

            if (absDist < 0.4) {
              card.style.boxShadow = "0 32px 85px -12px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 255, 255, 0.35)";
              card.style.pointerEvents = "auto";
            } else {
              card.style.boxShadow = "0 16px 45px -10px rgba(0, 0, 0, 0.32), 0 0 0 1px rgba(255, 255, 255, 0.15)";
              card.style.pointerEvents = absDist > 1.2 ? "none" : "auto";
            }
          });
        }
      } else if (animStyle === "horizontal") {
        // ══════════════════════════════════════════════════════════════════════
        // Style 3: Horizontal Runway (Kinetic Lateral Slide)
        // ══════════════════════════════════════════════════════════════════════
        const isMobile = window.innerWidth <= 768;
        const transMultiplier = isMobile ? 102 : 110;
        cards.forEach(function (card, idx) {
          const dist = floatIndex - idx; // 0 when active in center, positive when exited left, negative when coming from right
          const absDist = Math.abs(dist);

          const translateX = -dist * transMultiplier; // in percentage
          const scale = Math.max(isMobile ? 0.90 : 0.85, 1.0 - Math.min(0.15, absDist * 0.12));
          const opacity = Math.max(0, 1.0 - Math.min(1.0, absDist * 1.15));
          const brightness = Math.max(0.72, 1.0 - Math.min(0.28, absDist * 0.25));
          const zIndex = Math.max(1, 50 - Math.round(absDist * 10));

          card.style.transform = "translate3d(" + translateX.toFixed(2) + "%, 0, 0) scale(" + scale.toFixed(3) + ")";
          card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
          card.style.opacity = opacity.toFixed(3);
          card.style.zIndex = String(zIndex);
          card.style.visibility = absDist > 1.25 ? "hidden" : "visible";
          card.style.pointerEvents = absDist < 0.4 ? "auto" : "none";

          if (absDist < 0.4) {
            card.style.boxShadow = "0 32px 85px -12px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.35)";
          } else {
            card.style.boxShadow = "0 16px 45px -10px rgba(0, 0, 0, 0.30), 0 0 0 1px rgba(255, 255, 255, 0.15)";
          }
        });
      } else if (animStyle === "flip") {
        // ══════════════════════════════════════════════════════════════════════
        // Style 4: 3D Flip & Turn (Editorial Page Reveal)
        // ══════════════════════════════════════════════════════════════════════
        const isMobile = window.innerWidth <= 768;
        const maxRot = isMobile ? 65 : 85;
        const shiftX = isMobile ? -25 : -40;

        cards.forEach(function (card, idx) {
          if (idx < activeIdx) {
            // Already turned past like a book page to the left
            card.style.transform = "rotateY(-" + maxRot + "deg) translate3d(" + shiftX + "px, 0, 0) scale(0.92)";
            card.style.filter = "brightness(0.6)";
            card.style.opacity = "0";
            card.style.visibility = "hidden";
            card.style.pointerEvents = "none";
          } else if (idx === activeIdx) {
            // Active card: turning open if scrolling towards next
            const cardP = (progress - idx * segment) / segment;
            if (idx < totalCards - 1 && cardP > 0) {
              const rotY = -cardP * maxRot;
              const transX = isMobile ? -cardP * 25 : 0;
              const scale = 1 - cardP * (isMobile ? 0.05 : 0.08);
              const brightness = 1 - cardP * 0.4;
              const opacity = Math.max(0, 1 - cardP * 1.15);
              card.style.transform = "rotateY(" + rotY.toFixed(2) + "deg) translate3d(" + transX.toFixed(2) + "px, 0, 0) scale(" + scale.toFixed(3) + ")";
              card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
              card.style.opacity = opacity.toFixed(3);
              card.style.zIndex = "40";
              card.style.visibility = "visible";
              card.style.pointerEvents = cardP < 0.4 ? "auto" : "none";
            } else {
              card.style.transform = "rotateY(0deg) translate3d(0, 0, 0) scale(1)";
              card.style.filter = "brightness(1)";
              card.style.opacity = "1";
              card.style.zIndex = "40";
              card.style.visibility = "visible";
              card.style.pointerEvents = "auto";
            }
          } else if (idx === activeIdx + 1) {
            // Next card underneath: gently rising into flat focus
            const cardP = Math.max(0, Math.min(1, (progress - activeIdx * segment) / segment));
            const rotY = (1 - cardP) * (isMobile ? 12 : 18);
            const scale = (isMobile ? 0.96 : 0.94) + cardP * (isMobile ? 0.04 : 0.06);
            const brightness = 0.82 + cardP * 0.18;
            card.style.transform = "rotateY(" + rotY.toFixed(2) + "deg) translate3d(0, 0, 0) scale(" + scale.toFixed(3) + ")";
            card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
            card.style.opacity = "1";
            card.style.zIndex = "30";
            card.style.visibility = "visible";
            card.style.pointerEvents = cardP > 0.6 ? "auto" : "none";
          } else {
            // Later cards resting underneath
            card.style.transform = "rotateY(" + (isMobile ? 12 : 18) + "deg) translate3d(0, 0, 0) scale(0.92)";
            card.style.filter = "brightness(0.7)";
            card.style.opacity = "0";
            card.style.visibility = "hidden";
            card.style.zIndex = "10";
            card.style.pointerEvents = "none";
          }
        });
      } else {
        // ══════════════════════════════════════════════════════════════════════
        // Style 1: Stacked Deck (Overlapping Cards with Stacking & Dimming)
        // ══════════════════════════════════════════════════════════════════════
        cards.forEach(function (card, idx) {
          if (idx === 0) {
            if (progress > 0) {
              const p1 = Math.min(1, progress / segment);
              const scale = 1 - p1 * 0.05;
              const brightness = 1 - p1 * 0.15;
              card.style.transform = "translate3d(0, 0, 0) scale(" + scale.toFixed(3) + ")";
              card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
            } else {
              card.style.transform = "translate3d(0, 0, 0) scale(1)";
              card.style.filter = "brightness(1)";
            }
            card.style.opacity = "1";
            card.style.pointerEvents = activeIdx === 0 ? "auto" : "none";
            return;
          }

          const startProgress = (idx - 1) * segment;
          const endProgress = idx * segment;

          if (progress < startProgress) {
            card.style.transform = "translate3d(0, 120vh, 0)";
            card.style.opacity = "0";
            card.style.visibility = "hidden";
            card.style.filter = "brightness(1)";
            card.style.pointerEvents = "none";
          } else if (progress >= endProgress) {
            card.style.visibility = "visible";
            const nextIdx = idx + 1;
            if (nextIdx < totalCards && progress > endProgress) {
              const nextStart = idx * segment;
              const nextEnd = (idx + 1) * segment;
              const nextP = Math.min(1, (progress - nextStart) / (nextEnd - nextStart));
              const scale = 1 - nextP * 0.05;
              const brightness = 1 - nextP * 0.15;
              card.style.transform = "translate3d(0, 0, 0) scale(" + scale.toFixed(3) + ")";
              card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
            } else {
              card.style.transform = "translate3d(0, 0, 0) scale(1)";
              card.style.filter = "brightness(1)";
            }
            card.style.opacity = "1";
            card.style.pointerEvents = activeIdx === idx ? "auto" : "none";
          } else {
            card.style.visibility = "visible";
            const cardP = (progress - startProgress) / (endProgress - startProgress);
            const translateY = (1 - cardP) * 110;
            card.style.transform = "translate3d(0, " + translateY.toFixed(2) + "vh, 0) scale(1)";
            card.style.opacity = "1";
            card.style.filter = "brightness(1)";
            card.style.pointerEvents = cardP > 0.6 ? "auto" : "none";
          }
        });
      }

      // Update counter and right thumbnail dock
      if (activeIdx !== currentActiveIdx) {
        currentActiveIdx = activeIdx;

        if (counterNum) {
          counterNum.style.transform = "translateY(-4px)";
          counterNum.style.opacity = "0.7";
          if (counterTimer) clearTimeout(counterTimer);
          counterTimer = setTimeout(function () {
            counterNum.textContent = padZero(activeIdx + 1);
            counterNum.style.transform = "translateY(0)";
            counterNum.style.opacity = "1";
          }, 100);
        }

        thumbBtns.forEach(function (btn, bIdx) {
          if (bIdx === activeIdx) {
            btn.classList.add("ssl-thumb--active");
          } else {
            btn.classList.remove("ssl-thumb--active");
          }
        });
      }
    }

    function onScroll() {
      if (!isTicking) {
        window.requestAnimationFrame(function () {
          renderCards();
          isTicking = false;
        });
        isTicking = true;
      }
    }

    // Thumbnail click navigation
    function onThumbClick(e) {
      e.preventDefault();
      const btn = e.currentTarget;
      const targetIdx = parseInt(btn.dataset.sslThumbIdx, 10);
      if (isNaN(targetIdx) || !cards[targetIdx]) return;

      const vh = window.innerHeight;
      const stageOffsetTop = stage ? parseFloat(window.getComputedStyle(stage).top) || 0 : 0;
      const maxScroll = sectionRoot.offsetHeight - vh;
      if (maxScroll <= 0) return;

      const targetProgress = targetIdx / (cards.length - 1);
      const sectionTop =
        sectionRoot.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop);
      const targetScrollY = sectionTop - stageOffsetTop + targetProgress * maxScroll;

      window.scrollTo({
        top: targetScrollY,
        behavior: "smooth"
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    thumbBtns.forEach(function (btn) {
      btn.addEventListener("click", onThumbClick);
    });

    // Initial render
    renderCards();
    setTimeout(renderCards, 150);

    function showCardInstantly(targetIdx) {
      if (targetIdx < 0 || targetIdx >= cards.length) return;
      currentActiveIdx = targetIdx;

      if (animStyle === "scroll") {
        if (deck && cards.length > 0) {
          const firstCardH = cards[0].offsetHeight || 540;
          const gap = parseFloat(window.getComputedStyle(deck).gap) || 36;
          const cardStep = firstCardH + gap;
          const targetP = cards.length > 1 ? targetIdx / (cards.length - 1) : 0;
          const translateY = -(firstCardH / 2 + targetP * (cards.length - 1) * cardStep);
          deck.style.transform = "translate3d(-50%, " + translateY.toFixed(2) + "px, 0)";

          cards.forEach(function (card, idx) {
            const dist = targetIdx - idx;
            const absDist = Math.abs(dist);
            const scale = Math.max(0.84, 1.02 - Math.min(0.18, absDist * 0.15));
            const tilt = Math.max(-7, Math.min(7, -dist * 5));
            const brightness = Math.max(0.70, 1.0 - Math.min(0.30, absDist * 0.22));
            const opacity = Math.max(0.40, 1.0 - Math.min(0.60, absDist * 0.35));
            const zIndex = Math.max(1, 50 - Math.round(absDist * 10));

            card.style.transform = "scale(" + scale.toFixed(3) + ") rotateX(" + tilt.toFixed(2) + "deg)";
            card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
            card.style.opacity = opacity.toFixed(3);
            card.style.zIndex = String(zIndex);

            if (absDist < 0.4) {
              card.style.boxShadow = "0 32px 85px -12px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 255, 255, 0.35)";
              card.style.pointerEvents = "auto";
            } else {
              card.style.boxShadow = "0 16px 45px -10px rgba(0, 0, 0, 0.32), 0 0 0 1px rgba(255, 255, 255, 0.15)";
              card.style.pointerEvents = absDist > 1.2 ? "none" : "auto";
            }
          });
        }
      } else if (animStyle === "horizontal") {
        const isMobile = window.innerWidth <= 768;
        const transMultiplier = isMobile ? 102 : 110;
        cards.forEach(function (card, idx) {
          const dist = targetIdx - idx;
          const absDist = Math.abs(dist);
          const translateX = -dist * transMultiplier;
          const scale = Math.max(isMobile ? 0.90 : 0.85, 1.0 - Math.min(0.15, absDist * 0.12));
          const opacity = Math.max(0, 1.0 - Math.min(1.0, absDist * 1.15));
          const brightness = Math.max(0.72, 1.0 - Math.min(0.28, absDist * 0.25));
          const zIndex = Math.max(1, 50 - Math.round(absDist * 10));

          card.style.transform = "translate3d(" + translateX.toFixed(2) + "%, 0, 0) scale(" + scale.toFixed(3) + ")";
          card.style.filter = "brightness(" + brightness.toFixed(3) + ")";
          card.style.opacity = opacity.toFixed(3);
          card.style.zIndex = String(zIndex);
          card.style.visibility = absDist > 1.25 ? "hidden" : "visible";
          card.style.pointerEvents = absDist < 0.4 ? "auto" : "none";
        });
      } else if (animStyle === "flip") {
        const isMobile = window.innerWidth <= 768;
        const maxRot = isMobile ? 65 : 85;
        const shiftX = isMobile ? -25 : -40;
        cards.forEach(function (card, idx) {
          if (idx < targetIdx) {
            card.style.transform = "rotateY(-" + maxRot + "deg) translate3d(" + shiftX + "px, 0, 0) scale(0.92)";
            card.style.filter = "brightness(0.6)";
            card.style.opacity = "0";
            card.style.visibility = "hidden";
            card.style.pointerEvents = "none";
          } else if (idx === targetIdx) {
            card.style.transform = "rotateY(0deg) translate3d(0, 0, 0) scale(1)";
            card.style.filter = "brightness(1)";
            card.style.opacity = "1";
            card.style.zIndex = "40";
            card.style.visibility = "visible";
            card.style.pointerEvents = "auto";
          } else {
            card.style.transform = "rotateY(" + (isMobile ? 12 : 18) + "deg) translate3d(0, 0, 0) scale(0.92)";
            card.style.filter = "brightness(0.7)";
            card.style.opacity = "0";
            card.style.visibility = "hidden";
            card.style.zIndex = "10";
            card.style.pointerEvents = "none";
          }
        });
      } else {
        cards.forEach(function (card, idx) {
          if (idx < targetIdx) {
            card.style.transform = "translate3d(0, 0, 0) scale(0.95)";
            card.style.filter = "brightness(0.85)";
            card.style.opacity = "1";
            card.style.visibility = "visible";
            card.style.pointerEvents = "none";
          } else if (idx === targetIdx) {
            card.style.transform = "translate3d(0, 0, 0) scale(1)";
            card.style.filter = "brightness(1)";
            card.style.opacity = "1";
            card.style.visibility = "visible";
            card.style.pointerEvents = "auto";
          } else {
            card.style.transform = "translate3d(0, 120vh, 0)";
            card.style.filter = "brightness(1)";
            card.style.opacity = "0";
            card.style.visibility = "hidden";
            card.style.pointerEvents = "none";
          }
        });
      }

      if (counterNum) {
        counterNum.textContent = padZero(targetIdx + 1);
      }

      thumbBtns.forEach(function (btn, bIdx) {
        if (bIdx === targetIdx) {
          btn.classList.add("ssl-thumb--active");
        } else {
          btn.classList.remove("ssl-thumb--active");
        }
      });
    }

    function onBlockSelect(e) {
      if (e.target && e.target.closest("#ssl-section-" + sectionRoot.dataset.sectionId)) {
        const card = e.target.closest("[data-ssl-card]");
        if (card) {
          const idx = parseInt(card.dataset.sslIndex, 10);
          if (!isNaN(idx) && cards[idx]) {
            showCardInstantly(idx);
            const vh = window.innerHeight;
            const stageOffsetTop = stage ? parseFloat(window.getComputedStyle(stage).top) || 0 : 0;
            const maxScroll = sectionRoot.offsetHeight - vh;
            const targetProgress = idx / (cards.length - 1);
            const sectionTop =
              sectionRoot.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop);
            window.scrollTo({
              top: sectionTop - stageOffsetTop + targetProgress * maxScroll,
              behavior: "smooth"
            });
          }
        }
      }
    }

    document.addEventListener("shopify:block:select", onBlockSelect);

    // Cleanup on unload
    function cleanup() {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("shopify:block:select", onBlockSelect);

      if (counterTimer) clearTimeout(counterTimer);

      thumbBtns.forEach(function (btn) {
        btn.removeEventListener("click", onThumbClick);
      });

      sectionRoot.dataset.sslInitialized = "false";
    }

    function onSectionUnload(e) {
      if (e.target && e.target.contains(sectionRoot)) {
        cleanup();
        document.removeEventListener("shopify:section:unload", onSectionUnload);
      }
    }

    document.addEventListener("shopify:section:unload", onSectionUnload);
  }

  function initAll() {
    document.querySelectorAll(".ssl-section").forEach(initStickyLookbook);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function (e) {
    const root = e.target.classList.contains("ssl-section")
      ? e.target
      : e.target.querySelector(".ssl-section");
    if (root) {
      initStickyLookbook(root);
    }
  });
})();
