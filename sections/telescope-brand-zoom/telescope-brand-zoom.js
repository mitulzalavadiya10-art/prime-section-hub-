/**
 * Telescope Brand Zoom - Scroll Animation Controller
 * Inspired by Luxury Editorial 3D Telescopic Zoom
 */

(function () {
  'use strict';

  class TelescopeBrandZoom {
    constructor(container) {
      this.container = container;
      this.sectionId = container.dataset.sectionId || 'tbz';
      this.scene = container.querySelector('.tbz-scene');
      if (!this.container || !this.scene) return;

      this.media = this.scene.querySelector('.tbz-media');
      this.mediaBack = this.scene.querySelector('.tbz-media-back');
      this.backImg = this.scene.querySelector('.tbz-media-back img, .tbz-media-back .tbz-media-placeholder');
      this.cardContent = this.scene.querySelector('.tbz-card-content');
      this.bottomCta = this.scene.querySelector('.tbz-bottom-cta');
      this.smallImages = Array.from(this.scene.querySelectorAll('.tbz-image-item'));
      this.titleLeft = this.scene.querySelector('.tbz-title-left');
      this.titleRight = this.scene.querySelector('.tbz-title-right');
      this.subtitle = this.scene.querySelector('.tbz-subtitle');
      this.progressBar = this.scene.querySelector('.tbz-progress-fill');
      this.progressLabel = this.scene.querySelector('.tbz-progress-label');

      this.isDestroyed = false;
      this.rafId = null;
      this.timeline = null;
      this.scrollTrigger = null;

      this.onScroll = this.onScroll.bind(this);
      this.init();
    }

    init() {
      if (typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined') {
        this.initGsap();
      } else {
        this.loadGsap()
          .then(() => {
            if (!this.isDestroyed) this.initGsap();
          })
          .catch(() => {
            if (!this.isDestroyed) this.initNativeFallback();
          });
      }
    }

    loadGsap() {
      return new Promise((resolve, reject) => {
        if (typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined') {
          return resolve();
        }

        const loadScript = (src) => {
          return new Promise((res, rej) => {
            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.onload = res;
            script.onerror = rej;
            document.head.appendChild(script);
          });
        };

        loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js')
          .then(() => loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/ScrollTrigger.min.js'))
          .then(() => {
            if (window.gsap && window.ScrollTrigger) {
              window.gsap.registerPlugin(window.ScrollTrigger);
              resolve();
            } else {
              reject(new Error('GSAP failed to register'));
            }
          })
          .catch(reject);
      });
    }

    initGsap() {
      const gsap = window.gsap;
      const ScrollTrigger = window.ScrollTrigger;
      if (!gsap || !ScrollTrigger) {
        this.initNativeFallback();
        return;
      }

      gsap.registerPlugin(ScrollTrigger);

      // Set initial state
      if (this.smallImages.length) {
        gsap.set(this.smallImages, {
          transformStyle: 'preserve-3d',
          backfaceVisibility: 'hidden',
          force3D: true,
        });
      }

      if (this.media) {
        gsap.set(this.media, { scale: 0, opacity: 0, force3D: true });
      }

      if (this.cardContent) {
        gsap.set(this.cardContent, { opacity: 0, y: 25 });
      }

      const isMobile = window.innerWidth <= 768;
      const xDistance = isMobile ? '55vw' : '65vw';
      const maxScale = 1.0;
      const animEnd = 0.82;

      this.timeline = gsap.timeline({
        scrollTrigger: {
          trigger: this.container,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.1,
          onUpdate: (self) => {
            const p = Math.round(self.progress * 100);
            if (this.progressBar) this.progressBar.style.width = `${p}%`;
            if (this.progressLabel) this.progressLabel.textContent = `${p}%`;
          },
        },
      });

      this.scrollTrigger = this.timeline.scrollTrigger;

      // 1. Center card fades in fast and expands to 100% FULL SCREEN
      if (this.media) {
        this.timeline.to(this.media, { opacity: 1, duration: 0.08, ease: 'none' }, 0);
        this.timeline.to(this.media, { scale: maxScale, duration: animEnd, ease: 'none' }, 0);
      }

      // Smoothly transition card border-radius to 0px at full screen expansion
      if (this.mediaBack) {
        this.timeline.to(this.mediaBack, { borderRadius: '0px', duration: animEnd, ease: 'none' }, 0);
      }

      // In-image content (heading, subheading, button) fades into view ONLY when card is nearly fully expanded
      if (this.cardContent) {
        this.timeline.fromTo(
          this.cardContent,
          { opacity: 0, y: 22, pointerEvents: 'none' },
          { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.22, ease: 'power2.out' },
          0.62
        );
      }

      // Initial bottom pill button fades out early on scroll
      if (this.bottomCta) {
        this.timeline.to(this.bottomCta, { opacity: 0, duration: 0.15, ease: 'none' }, 0);
      }

      // Subtitle fades out early on scroll
      if (this.subtitle) {
        this.timeline.to(this.subtitle, { opacity: 0, duration: 0.18, ease: 'none' }, 0);
      }

      // 2. Parallax zoom inside media card
      if (this.backImg) {
        this.timeline.to(this.backImg, { scale: 1.15, duration: animEnd, ease: 'none' }, 0);
      }

      // 3. Telescopic fly-past of floating collage images
      if (this.smallImages.length) {
        this.timeline.to(
          this.smallImages,
          {
            z: '150vh',
            duration: animEnd,
            ease: 'none',
            stagger: { amount: 0.18, from: 'center' },
          },
          0
        );
      }

      // 4. Split title moves outward AND fades out smoothly so it never peeks out from the sides
      if (this.titleLeft) {
        this.timeline.to(this.titleLeft, { x: `-${xDistance}`, opacity: 0, duration: 0.48, ease: 'power1.out' }, 0);
      }
      if (this.titleRight) {
        this.timeline.to(this.titleRight, { x: xDistance, opacity: 0, duration: 0.48, ease: 'power1.out' }, 0);
      }
    }

    initNativeFallback() {
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onScroll, { passive: true });
      this.onScroll();
    }

    onScroll() {
      if (this.isDestroyed || !this.container) return;
      if (this.rafId) cancelAnimationFrame(this.rafId);

      this.rafId = requestAnimationFrame(() => {
        const rect = this.container.getBoundingClientRect();
        const totalScroll = rect.height - window.innerHeight;
        if (totalScroll <= 0) return;

        const currentScroll = -rect.top;
        const rawProgress = Math.max(0, Math.min(1, currentScroll / totalScroll));
        const pPercent = Math.round(rawProgress * 100);

        if (this.progressBar) this.progressBar.style.width = `${pPercent}%`;
        if (this.progressLabel) this.progressLabel.textContent = `${pPercent}%`;

        const animEnd = 0.82;
        const norm = Math.min(1, rawProgress / animEnd);

        // Center card expansion to FULL SCREEN (scale: 1.0)
        if (this.media) {
          const opacity = Math.min(1, rawProgress / 0.08);
          const maxScale = 1.0;
          const scale = norm * maxScale;
          this.media.style.opacity = opacity.toFixed(3);
          this.media.style.transform = `scale(${scale.toFixed(4)})`;
        }

        if (this.mediaBack) {
          const initialRadius = parseFloat(getComputedStyle(this.container).getPropertyValue('--tbz-card-radius')) || 64;
          const currentRadius = Math.max(0, (1 - norm) * initialRadius);
          this.mediaBack.style.borderRadius = `${currentRadius.toFixed(1)}px`;
        }

        if (this.backImg) {
          const innerScale = 1 + norm * 0.18;
          this.backImg.style.transform = `scale(${innerScale.toFixed(4)})`;
        }

        // In-image content fades and slides into view ONLY when card is almost full screen
        if (this.cardContent) {
          if (norm >= 0.62) {
            const contentNorm = Math.min(1, (norm - 0.62) / 0.28);
            this.cardContent.style.opacity = contentNorm.toFixed(3);
            this.cardContent.style.transform = `translateY(${((1 - contentNorm) * 20).toFixed(1)}px)`;
            this.cardContent.style.pointerEvents = contentNorm > 0.8 ? 'auto' : 'none';
          } else {
            this.cardContent.style.opacity = '0';
            this.cardContent.style.pointerEvents = 'none';
          }
        }

        // Initial bottom button and subtitle fade out
        if (this.bottomCta) {
          this.bottomCta.style.opacity = Math.max(0, 1 - rawProgress / 0.15).toFixed(3);
        }
        if (this.subtitle) {
          this.subtitle.style.opacity = Math.max(0, 1 - rawProgress / 0.18).toFixed(3);
        }

        // Title split and fade out cleanly so text never shows behind zoomed card
        const isMobile = window.innerWidth <= 768;
        const maxDist = isMobile ? 55 : 65;
        const xDist = (norm * maxDist).toFixed(2);
        const titleOpacity = Math.max(0, 1 - norm * 2.1).toFixed(3);
        if (this.titleLeft) {
          this.titleLeft.style.transform = `translateX(-${xDist}vw)`;
          this.titleLeft.style.opacity = titleOpacity;
        }
        if (this.titleRight) {
          this.titleRight.style.transform = `translateX(${xDist}vw)`;
          this.titleRight.style.opacity = titleOpacity;
        }

        // Small floating collage images z-transform
        if (this.smallImages.length) {
          const count = this.smallImages.length;
          this.smallImages.forEach((img, idx) => {
            const distFromCenter = Math.abs(idx - (count - 1) / 2) / (count / 2);
            const itemNorm = Math.max(0, Math.min(1, (rawProgress - distFromCenter * 0.1) / (animEnd - 0.1)));
            const zVal = (itemNorm * 150).toFixed(1);
            img.style.transform = `translate3d(0, 0, ${zVal}vh)`;
          });
        }
      });
    }

    destroy() {
      this.isDestroyed = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      window.removeEventListener('scroll', this.onScroll);
      window.removeEventListener('resize', this.onScroll);

      if (this.timeline) {
        this.timeline.kill();
        this.timeline = null;
      }
      if (this.scrollTrigger) {
        this.scrollTrigger.kill();
        this.scrollTrigger = null;
      }
    }
  }

  // Section Lifecycle & Shopify Editor hook
  function initSections() {
    const sections = document.querySelectorAll('.tbz-section');
    sections.forEach((sec) => {
      if (!sec._tbzInstance) {
        sec._tbzInstance = new TelescopeBrandZoom(sec);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSections);
  } else {
    initSections();
  }

  // Shopify Theme Editor Events
  document.addEventListener('shopify:section:load', (e) => {
    const sec = e.target.querySelector('.tbz-section') || (e.target.classList.contains('tbz-section') ? e.target : null);
    if (sec) {
      if (sec._tbzInstance) sec._tbzInstance.destroy();
      sec._tbzInstance = new TelescopeBrandZoom(sec);
    }
  });

  document.addEventListener('shopify:section:unload', (e) => {
    const sec = e.target.querySelector('.tbz-section') || (e.target.classList.contains('tbz-section') ? e.target : null);
    if (sec && sec._tbzInstance) {
      sec._tbzInstance.destroy();
      sec._tbzInstance = null;
    }
  });

  document.addEventListener('shopify:section:reorder', () => {
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  });
})();
