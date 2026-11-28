/**
 * Atelier Hero Slider — Luxury High-Fashion Slider Engine
 * Prime Section Hub
 * Features:
 * - Silky smooth hardware-accelerated slide and crossfade transitions
 * - Smart autoplay with hover-pause and viewport intersection pausing
 * - Touch swipe gestures for mobile
 * - Shopify Theme Editor full lifecycle synchronization (re-init, unload cleanup, block selection)
 * - Keyboard navigation (ArrowLeft / ArrowRight)
 */
(function () {
  'use strict';

  function initAtelierHeroSlider(section) {
    if (!section || section.dataset.ahsInit === 'true') return;
    section.dataset.ahsInit = 'true';

    const track = section.querySelector('.ahs-slider-track');
    const slides = Array.from(section.querySelectorAll('.ahs-slide'));
    const navNext = section.querySelector('.ahs-nav-btn[data-ahs-action="next"]');
    const navPrev = section.querySelector('.ahs-nav-btn[data-ahs-action="prev"]');
    const dots = Array.from(section.querySelectorAll('.ahs-dot'));

    if (!track || slides.length === 0) return;

    const transitionMode = section.dataset.transition || 'slide';
    const isAutoplay = section.dataset.autoplay === 'true';
    const autoplaySpeed = (parseFloat(section.dataset.autoplaySpeed) || 6) * 1000;

    let currentIndex = 0;
    let autoplayTimer = null;
    let isIntersecting = true;
    let isHovered = false;

    // Go to slide
    function goToSlide(index) {
      if (index < 0) {
        currentIndex = slides.length - 1;
      } else if (index >= slides.length) {
        currentIndex = 0;
      } else {
        currentIndex = index;
      }

      if (transitionMode === 'slide') {
        track.style.transform = 'translate3d(-' + (currentIndex * 100) + '%, 0, 0)';
      } else {
        track.style.transform = '';
      }

      slides.forEach(function (slide, i) {
        if (i === currentIndex) {
          slide.classList.add('ahs-slide--active');
          slide.setAttribute('aria-hidden', 'false');
        } else {
          slide.classList.remove('ahs-slide--active');
          slide.setAttribute('aria-hidden', 'true');
        }
      });

      dots.forEach(function (dot, i) {
        if (i === currentIndex) {
          dot.classList.add('ahs-dot--active');
          dot.setAttribute('aria-selected', 'true');
        } else {
          dot.classList.remove('ahs-dot--active');
          dot.setAttribute('aria-selected', 'false');
        }
      });

      const activeSlide = slides[currentIndex];
      if (activeSlide && activeSlide.classList.contains('ahs-slide--is-placeholder')) {
        section.classList.add('ahs-state--light-nav');
      } else {
        section.classList.remove('ahs-state--light-nav');
      }
    }

    function nextSlide() {
      goToSlide(currentIndex + 1);
    }

    function prevSlide() {
      goToSlide(currentIndex - 1);
    }

    // Autoplay Timer Controls
    function startAutoplay() {
      if (!isAutoplay || slides.length <= 1) return;
      stopAutoplay();
      autoplayTimer = setInterval(function () {
        if (isIntersecting && !isHovered && document.visibilityState === 'visible') {
          nextSlide();
        }
      }, autoplaySpeed);
    }

    function stopAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = null;
      }
    }

    // Navigation button clicks
    function onNextClick(e) {
      e.preventDefault();
      nextSlide();
      if (isAutoplay) startAutoplay();
    }

    function onPrevClick(e) {
      e.preventDefault();
      prevSlide();
      if (isAutoplay) startAutoplay();
    }

    if (navNext) navNext.addEventListener('click', onNextClick);
    if (navPrev) navPrev.addEventListener('click', onPrevClick);

    // Dot clicks
    dots.forEach(function (dot) {
      dot.addEventListener('click', function (e) {
        e.preventDefault();
        const targetIndex = parseInt(dot.getAttribute('data-ahs-index'), 10);
        if (!isNaN(targetIndex)) {
          goToSlide(targetIndex);
          if (isAutoplay) startAutoplay();
        }
      });
    });

    // Hover Pause
    function onMouseEnter() {
      isHovered = true;
    }

    function onMouseLeave() {
      isHovered = false;
    }

    section.addEventListener('mouseenter', onMouseEnter);
    section.addEventListener('mouseleave', onMouseLeave);

    // Touch Swipe Gestures
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    function onTouchStart(e) {
      if (!e.touches || e.touches.length === 0) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchEndX = touchStartX;
      touchEndY = touchStartY;
    }

    function onTouchMove(e) {
      if (!e.touches || e.touches.length === 0) return;
      touchEndX = e.touches[0].clientX;
      touchEndY = e.touches[0].clientY;
    }

    function onTouchEnd() {
      if (slides.length <= 1) return;
      const diffX = touchStartX - touchEndX;
      const diffY = touchStartY - touchEndY;
      // Ensure horizontal swipe is dominant and above threshold (40px)
      if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
        if (diffX > 0) {
          nextSlide();
        } else {
          prevSlide();
        }
        if (isAutoplay) startAutoplay();
      }
    }

    section.addEventListener('touchstart', onTouchStart, { passive: true });
    section.addEventListener('touchmove', onTouchMove, { passive: true });
    section.addEventListener('touchend', onTouchEnd, { passive: true });

    // Keyboard navigation
    function onKeyDown(e) {
      if (e.key === 'ArrowLeft') {
        prevSlide();
        if (isAutoplay) startAutoplay();
      } else if (e.key === 'ArrowRight') {
        nextSlide();
        if (isAutoplay) startAutoplay();
      }
    }
    section.addEventListener('keydown', onKeyDown);

    // Theme Editor Block Select & Deselect
    function onBlockSelect(e) {
      const blockId = (e.detail && e.detail.blockId) || (e.target && e.target.getAttribute && e.target.getAttribute('data-block-id'));
      const targetSlide = (e.target && e.target.closest && e.target.closest('.ahs-slide')) ||
        (blockId ? section.querySelector('.ahs-slide[data-block-id="' + blockId + '"]') : null);
      if (targetSlide) {
        const targetIndex = slides.indexOf(targetSlide);
        if (targetIndex !== -1) {
          stopAutoplay();
          goToSlide(targetIndex);
        }
      }
    }

    function onBlockDeselect() {
      if (isAutoplay) startAutoplay();
    }

    section.addEventListener('shopify:block:select', onBlockSelect);
    section.addEventListener('shopify:block:deselect', onBlockDeselect);

    // Intersection Observer to pause off-screen execution
    let observer = null;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          isIntersecting = entry.isIntersecting;
        });
      }, { threshold: 0.1 });
      observer.observe(section);
    }

    // Initial state
    goToSlide(0);
    startAutoplay();

    // Cleanup hook for Shopify Theme Editor & unmount
    section._ahsCleanup = function () {
      stopAutoplay();
      if (observer) observer.disconnect();
      if (navNext) navNext.removeEventListener('click', onNextClick);
      if (navPrev) navPrev.removeEventListener('click', onPrevClick);
      section.removeEventListener('mouseenter', onMouseEnter);
      section.removeEventListener('mouseleave', onMouseLeave);
      section.removeEventListener('touchstart', onTouchStart);
      section.removeEventListener('touchmove', onTouchMove);
      section.removeEventListener('touchend', onTouchEnd);
      section.removeEventListener('keydown', onKeyDown);
      section.removeEventListener('shopify:block:select', onBlockSelect);
      section.removeEventListener('shopify:block:deselect', onBlockDeselect);
      delete section.dataset.ahsInit;
    };

    // External jump to block method for Theme Editor
    section._ahsGoToBlock = function (blockId) {
      const targetIndex = slides.findIndex(function (s) {
        return s.getAttribute('data-block-id') === blockId;
      });
      if (targetIndex !== -1) {
        goToSlide(targetIndex);
        stopAutoplay();
      }
    };
  }

  function loadAllSections() {
    document.querySelectorAll('.ahs-section-root').forEach(initAtelierHeroSlider);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  // Shopify Theme Editor Hooks
  document.addEventListener('shopify:section:load', function (e) {
    if (!e.target) return;
    const sec = (e.target.classList && e.target.classList.contains('ahs-section-root')) ? e.target : e.target.querySelector('.ahs-section-root');
    if (sec) {
      if (sec._ahsCleanup) sec._ahsCleanup();
      initAtelierHeroSlider(sec);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (!e.target) return;
    const sec = (e.target.classList && e.target.classList.contains('ahs-section-root')) ? e.target : e.target.querySelector('.ahs-section-root');
    if (sec && sec._ahsCleanup) {
      sec._ahsCleanup();
    }
  });

  document.addEventListener('shopify:block:select', function (e) {
    if (!e.target) return;
    const targetSlide = e.target.closest ? e.target.closest('.ahs-slide') : null;
    const sec = (targetSlide && targetSlide.closest('.ahs-section-root')) ||
      (e.target.querySelector && e.target.querySelector('.ahs-section-root'));
    if (sec && sec._ahsGoToBlock && e.detail && e.detail.blockId) {
      sec._ahsGoToBlock(e.detail.blockId);
    }
  });
})();
