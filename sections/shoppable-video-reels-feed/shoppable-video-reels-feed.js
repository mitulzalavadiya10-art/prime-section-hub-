/* Shoppable Video Reels Feed JavaScript */
(function () {
  function initShoppableVideoReels(section) {
    if (!section || section.dataset.svrfInitialized === 'true') return;
    section.dataset.svrfInitialized = 'true';

    const cards = section.querySelectorAll('.svrf-card');
    const grid = section.querySelector('.svrf-grid');
    const cleanups = [];
    let observer = null;

    // Smooth Mouse Drag & Touch Swipe Horizontal Scroll
    if (grid) {
      let isDown = false;
      let startX;
      let scrollLeft;

      const onMouseDown = (e) => {
        isDown = true;
        startX = e.pageX - grid.offsetLeft;
        scrollLeft = grid.scrollLeft;
      };

      const onMouseLeave = () => {
        isDown = false;
      };

      const onMouseUp = () => {
        isDown = false;
      };

      const onMouseMove = (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - grid.offsetLeft;
        const walk = (x - startX) * 1.8; // Scroll speed multiplier
        grid.scrollLeft = scrollLeft - walk;
      };

      grid.addEventListener('mousedown', onMouseDown);
      grid.addEventListener('mouseleave', onMouseLeave);
      grid.addEventListener('mouseup', onMouseUp);
      grid.addEventListener('mousemove', onMouseMove);

      cleanups.push(() => {
        grid.removeEventListener('mousedown', onMouseDown);
        grid.removeEventListener('mouseleave', onMouseLeave);
        grid.removeEventListener('mouseup', onMouseUp);
        grid.removeEventListener('mousemove', onMouseMove);
      });
    }

    // IntersectionObserver for auto-previewing when scrolled into view
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          const card = entry.target;
          const video = card.querySelector('.svrf-video');
          if (!video) return;

          if (entry.isIntersecting && !card.classList.contains('user-paused')) {
            const playPromise = video.play();
            if (playPromise !== undefined) {
              playPromise.catch(() => {});
            }
          } else if (!card.classList.contains('is-playing')) {
            video.pause();
          }
        });
      }, { threshold: 0.5 });
    }

    // Reel Hover Video Play, Scroll Observer & Sound Toggle Logic
    cards.forEach(card => {
      const video = card.querySelector('.svrf-video');
      const soundBtn = card.querySelector('.svrf-sound-btn');

      if (!video) return;

      if (observer) {
        observer.observe(card);
      }

      // Play on mouseenter
      const onMouseEnter = function () {
        card.classList.remove('user-paused');
        card.classList.add('is-playing');
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
      };

      // Pause on mouseleave
      const onMouseLeave = function () {
        card.classList.remove('is-playing');
        video.pause();
      };

      // Tap / Click toggle for mobile & desktop
      const onCardClick = function (e) {
        if (e.target.closest('.svrf-product-pill') || e.target.closest('.svrf-sound-btn')) return;
        if (video.paused) {
          cards.forEach(c => {
            const v = c.querySelector('.svrf-video');
            if (v && v !== video) {
              c.classList.remove('is-playing');
              v.pause();
            }
          });
          card.classList.remove('user-paused');
          card.classList.add('is-playing');
          video.play().catch(() => {});
        } else {
          card.classList.add('user-paused');
          card.classList.remove('is-playing');
          video.pause();
        }
      };

      card.addEventListener('mouseenter', onMouseEnter);
      card.addEventListener('mouseleave', onMouseLeave);
      card.addEventListener('click', onCardClick);

      cleanups.push(() => {
        card.removeEventListener('mouseenter', onMouseEnter);
        card.removeEventListener('mouseleave', onMouseLeave);
        card.removeEventListener('click', onCardClick);
        video.pause();
      });

      // Mute / Unmute sound button click
      if (soundBtn) {
        const onSoundClick = function (e) {
          e.stopPropagation();
          e.preventDefault();

          video.muted = !video.muted;

          const iconMuted = soundBtn.querySelector('.svrf-icon-muted');
          const iconUnmuted = soundBtn.querySelector('.svrf-icon-unmuted');

          if (video.muted) {
            if (iconMuted) iconMuted.style.display = 'block';
            if (iconUnmuted) iconUnmuted.style.display = 'none';
          } else {
            if (iconMuted) iconMuted.style.display = 'none';
            if (iconUnmuted) iconUnmuted.style.display = 'block';
            if (video.paused) {
              card.classList.add('is-playing');
              video.play().catch(() => {});
            }
          }
        };

        soundBtn.addEventListener('click', onSoundClick);
        cleanups.push(() => {
          soundBtn.removeEventListener('click', onSoundClick);
        });
      }
    });

    section._cleanup = function () {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      cleanups.forEach(fn => fn());
      delete section.dataset.svrfInitialized;
    };
  }

  function loadAllSections() {
    document.querySelectorAll('.svrf-section').forEach(initShoppableVideoReels);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const svrf = e.target.querySelector('.svrf-section') || (e.target.classList.contains('svrf-section') ? e.target : null);
      if (svrf) {
        if (svrf._cleanup) svrf._cleanup();
        initShoppableVideoReels(svrf);
      }
    }
  });

  document.addEventListener('shopify:section:select', function (e) {
    if (e.target) {
      const svrf = e.target.querySelector('.svrf-section') || (e.target.classList.contains('svrf-section') ? e.target : null);
      if (svrf) initShoppableVideoReels(svrf);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const svrf = e.target.querySelector('.svrf-section') || (e.target.classList.contains('svrf-section') ? e.target : null);
      if (svrf && svrf._cleanup) {
        svrf._cleanup();
      }
    }
  });
})();
