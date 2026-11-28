(function() {
  function initLogoMarquee(section) {
    const wrapper = section.querySelector('.lmt-slider-wrapper');
    if (!wrapper || wrapper.getAttribute('data-animation-type') !== 'slide_pause') return;

    // Clean up any existing timers on this element
    if (section.dataset.lmtIntervalId) {
      clearInterval(parseInt(section.dataset.lmtIntervalId));
    }

    const track = wrapper.querySelector('.lmt-track');
    const list = track.querySelector('.lmt-list');
    const items = list.querySelectorAll('.lmt-item');
    if (items.length <= 1) return;

    const direction = wrapper.getAttribute('data-direction') || 'left';
    const pauseSec = parseFloat(wrapper.getAttribute('data-pause-duration')) || 2;
    const hoverPause = wrapper.getAttribute('data-hover-pause') === 'true';

    let currentIndex = 0;
    let timer = null;
    let isHovered = false;

    // Remove previously cloned items if any (to prevent piling up in the editor)
    const existingClones = list.querySelectorAll('.lmt-clone');
    existingClones.forEach(clone => clone.remove());

    // Clone items to make infinite loop seamless in slide_pause mode
    // We clone enough items to cover the viewport width
    const firstItemWidth = items[0].offsetWidth || 120;
    const visibleCount = Math.min(items.length, Math.ceil(wrapper.offsetWidth / firstItemWidth) + 1);
    for (let i = 0; i < visibleCount; i++) {
      const clone = items[i].cloneNode(true);
      clone.classList.add('lmt-clone');
      clone.setAttribute('aria-hidden', 'true');
      // Remove shopify attributes from clone to keep HTML clean
      clone.removeAttribute('data-shopify-editor-block');
      list.appendChild(clone);
    }

    function getStepWidth() {
      if (items.length === 0) return 0;
      const first = items[0];
      const next = items[1] || list.querySelectorAll('.lmt-clone')[0] || first;
      const rect1 = first.getBoundingClientRect();
      const rect2 = next.getBoundingClientRect();
      return Math.abs(rect2.left - rect1.left) || rect1.width || 120;
    }

    function slide() {
      if (isHovered && hoverPause) return;

      const stepWidth = getStepWidth();
      if (stepWidth === 0) return;

      currentIndex++;

      track.style.transition = 'transform 0.6s cubic-bezier(0.25, 1, 0.5, 1)';
      
      const offset = currentIndex * stepWidth;
      if (direction === 'left') {
        track.style.transform = 'translate3d(-' + offset + 'px, 0, 0)';
      } else {
        // Reverse direction slide offset
        track.style.transform = 'translate3d(-' + ((items.length - currentIndex) * stepWidth) + 'px, 0, 0)';
      }

      // Smooth circular wrap-around
      if (currentIndex >= items.length) {
        setTimeout(() => {
          track.style.transition = 'none';
          currentIndex = 0;
          if (direction === 'left') {
            track.style.transform = 'translate3d(0, 0, 0)';
          } else {
            track.style.transform = 'translate3d(-' + (items.length * stepWidth) + 'px, 0, 0)';
          }
        }, 600);
      }
    }

    function startTimer() {
      timer = setInterval(slide, (pauseSec * 1000) + 600);
      section.dataset.lmtIntervalId = timer;
    }

    // Set initial position for Right-to-Left vs Left-to-Right
    if (direction === 'right') {
      const stepWidth = getStepWidth();
      track.style.transition = 'none';
      track.style.transform = 'translate3d(-' + (items.length * stepWidth) + 'px, 0, 0)';
      currentIndex = 0;
    }

    if (hoverPause) {
      wrapper.addEventListener('mouseenter', () => { isHovered = true; });
      wrapper.addEventListener('mouseleave', () => { isHovered = false; });
    }

    // Reset layout on window resize to ensure correct step calculations
    let resizeTimer;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        track.style.transition = 'none';
        currentIndex = 0;
        const stepWidth = getStepWidth();
        if (direction === 'left') {
          track.style.transform = 'translate3d(0, 0, 0)';
        } else {
          track.style.transform = 'translate3d(-' + (items.length * stepWidth) + 'px, 0, 0)';
        }
      }, 150);
    };
    window.addEventListener('resize', onResize, { passive: true });

    section._cleanup = () => {
      if (timer) clearInterval(timer);
      if (section.dataset.lmtIntervalId) clearInterval(parseInt(section.dataset.lmtIntervalId));
      window.removeEventListener('resize', onResize);
    };

    startTimer();
  }

  // Initialize on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      document.querySelectorAll('.lmt-wrap').forEach(initLogoMarquee);
    });
  } else {
    document.querySelectorAll('.lmt-wrap').forEach(initLogoMarquee);
  }

  // Shopify Theme Editor support
  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', (event) => {
      const section = event.target.querySelector('.lmt-wrap');
      if (section) initLogoMarquee(section);
    });
    document.addEventListener('shopify:section:unload', (event) => {
      document.querySelectorAll('.lmt-wrap').forEach((section) => {
        if (section._cleanup) section._cleanup();
      });
    });
  }
})();
