/**
 * Sticky Story Showcase - Scroll-Driven Storytelling Animation Engine
 * Distinct hold stages with clean, collision-free text slides and image crossfades.
 */
(function () {
  function initStickyStorySection(sectionElem) {
    if (!sectionElem) return;
    if (sectionElem.dataset.initialized === 'true') return;
    sectionElem.dataset.initialized = 'true';

    const track = sectionElem.querySelector('.sss-track');
    const stage = sectionElem.querySelector('.sss-stage');
    const imageItems = Array.from(sectionElem.querySelectorAll('.sss-image-item'));
    const textBlocks = Array.from(sectionElem.querySelectorAll('.sss-text-block'));
    const dots = Array.from(sectionElem.querySelectorAll('.sss-dot'));

    const count = Math.min(imageItems.length, textBlocks.length);
    if (count <= 1) {
      if (imageItems[0]) {
        imageItems[0].style.opacity = '1';
        imageItems[0].style.visibility = 'visible';
      }
      if (textBlocks[0]) {
        textBlocks[0].style.opacity = '1';
        textBlocks[0].style.visibility = 'visible';
        textBlocks[0].style.transform = 'translateY(-50%) translateY(0px)';
        textBlocks[0].style.pointerEvents = 'auto';
      }
      return;
    }

    let targetProgress = 0;
    let currentProgress = 0;
    let animFrameId = null;

    function calculateTargetProgress() {
      if (!track) return 0;
      const trackRect = track.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const maxScrollDistance = trackRect.height - viewportHeight;

      if (maxScrollDistance <= 0) return 0;

      const scrolled = -trackRect.top;
      return Math.max(0, Math.min(1, scrolled / maxScrollDistance));
    }

    function renderStoryFrame() {
      // Smooth lerp damping
      currentProgress += (targetProgress - currentProgress) * 0.15;
      if (Math.abs(targetProgress - currentProgress) < 0.0004) {
        currentProgress = targetProgress;
      }

      // Map progress to segments: count slides = (count - 1) segments
      const segmentSpan = 1 / (count - 1);
      const activeSegment = Math.max(0, Math.min(count - 2, Math.floor(currentProgress / segmentSpan)));
      const segmentT = Math.max(0, Math.min(1, (currentProgress - (activeSegment * segmentSpan)) / segmentSpan));

      // Each segment has: Hold Slide A (0 to 0.35) -> Transition (0.35 to 0.65) -> Hold Slide B (0.65 to 1.0)
      const transStart = 0.35;
      const transEnd = 0.65;
      let ease = 0;

      if (segmentT <= transStart) {
        ease = 0;
      } else if (segmentT >= transEnd) {
        ease = 1;
      } else {
        const rawK = (segmentT - transStart) / (transEnd - transStart);
        // Smooth sine ease in-out
        ease = 0.5 - 0.5 * Math.cos(rawK * Math.PI);
      }

      // Render each slide
      for (let i = 0; i < count; i++) {
        const img = imageItems[i];
        const txt = textBlocks[i];

        if (i === activeSegment) {
          // Outgoing Slide
          const imgOpacity = Math.max(0, 1 - ease);
          // Text fades out fast as it moves UP
          const txtOpacity = Math.max(0, 1 - (ease * 1.5));
          const txtY = -ease * 70; // Slides UP by 70px

          if (img) {
            img.style.opacity = imgOpacity.toFixed(3);
            img.style.visibility = imgOpacity > 0.01 ? 'visible' : 'hidden';
            img.style.transform = `scale(${(1 + ease * 0.03).toFixed(3)})`;
          }
          if (txt) {
            txt.style.opacity = txtOpacity.toFixed(3);
            txt.style.visibility = txtOpacity > 0.01 ? 'visible' : 'hidden';
            txt.style.transform = `translateY(-50%) translateY(${txtY.toFixed(1)}px)`;
            txt.style.pointerEvents = txtOpacity > 0.6 ? 'auto' : 'none';
          }
        } else if (i === activeSegment + 1) {
          // Incoming Slide
          const imgOpacity = Math.min(1, ease);
          // Text only fades in after outgoing is mostly gone
          const txtOpacity = Math.max(0, (ease - 0.3) / 0.7);
          const txtY = (1 - ease) * 70; // Enters from +70px BELOW

          if (img) {
            img.style.opacity = imgOpacity.toFixed(3);
            img.style.visibility = imgOpacity > 0.01 ? 'visible' : 'hidden';
            img.style.transform = `scale(${(1 + (1 - ease) * 0.03).toFixed(3)})`;
          }
          if (txt) {
            txt.style.opacity = txtOpacity.toFixed(3);
            txt.style.visibility = txtOpacity > 0.01 ? 'visible' : 'hidden';
            txt.style.transform = `translateY(-50%) translateY(${txtY.toFixed(1)}px)`;
            txt.style.pointerEvents = txtOpacity > 0.6 ? 'auto' : 'none';
          }
        } else {
          // Completely inactive slides
          if (img) {
            img.style.opacity = '0';
            img.style.visibility = 'hidden';
          }
          if (txt) {
            txt.style.opacity = '0';
            txt.style.visibility = 'hidden';
            const offset = i < activeSegment ? -80 : 80;
            txt.style.transform = `translateY(-50%) translateY(${offset}px)`;
            txt.style.pointerEvents = 'none';
          }
        }
      }

      // Update Navigation Dots
      if (dots.length > 0) {
        const activeIndex = segmentT < 0.5 ? activeSegment : activeSegment + 1;
        dots.forEach((dot, idx) => {
          if (idx === activeIndex) {
            dot.classList.add('active');
          } else {
            dot.classList.remove('active');
          }
        });
      }

      // Continue animation loop if still lerping
      if (Math.abs(targetProgress - currentProgress) > 0.0004) {
        animFrameId = window.requestAnimationFrame(renderStoryFrame);
      } else {
        animFrameId = null;
      }
    }

    function onScrollOrResize() {
      targetProgress = calculateTargetProgress();
      if (!animFrameId) {
        animFrameId = window.requestAnimationFrame(renderStoryFrame);
      }
    }

    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    sectionElem._cleanup = function() {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (animFrameId) {
        window.cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      delete sectionElem.dataset.initialized;
    };

    // Initial render
    targetProgress = calculateTargetProgress();
    currentProgress = targetProgress;
    renderStoryFrame();
  }

  function initAll() {
    document.querySelectorAll('.sss-section').forEach(initStickyStorySection);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target.classList.contains('sss-section') || e.target.querySelector('.sss-section')) {
      initAll();
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    document.querySelectorAll('.sss-section').forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
