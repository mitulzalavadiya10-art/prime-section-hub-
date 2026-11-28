(function () {
  function initCurvedArcCarousel(section) {
    if (!section || section.dataset.casInitialized === 'true') return;
    section.dataset.casInitialized = 'true';

    const stage = section.querySelector('.cas-arc-stage');
    const track = section.querySelector('.cas-wheel-track');
    const cards = Array.from(section.querySelectorAll('.cas-card'));

    if (!stage || !track || cards.length === 0) return;

    const isAutoRotate = track.dataset.autoRotate === 'true';

    // Dynamic card spacing in degrees (default 13deg)
    const cardSpacingDeg = parseFloat(track.dataset.cardSpacing) || 13;
    const N = cards.length;

    // Angle step in radians
    const angleStepRad = (cardSpacingDeg * Math.PI) / 180;

    // Total wheel circumference angle span covered by all cards
    const totalWheelSpanRad = N * angleStepRad;

    let currentAngle = 0;
    let targetAngle = 0;
    let isDragging = false;
    let startX = 0;
    let startAngle = 0;
    let isIntersecting = false;
    let animFrameId = null;

    function updateCardPositions() {
      const stageWidth = stage.clientWidth || window.innerWidth;

      // Virtual circle radius relative to stage width
      const R = Math.max(700, stageWidth * 0.95);

      cards.forEach(function (card, index) {
        // Base raw angle for this card
        const baseAngle = currentAngle + index * angleStepRad;

        // Wrap angle relative to circle center into [-totalWheelSpanRad / 2, +totalWheelSpanRad / 2]
        // Creates an infinite continuous 360-degree loop with ZERO empty spaces!
        let relativeAngle = (baseAngle % totalWheelSpanRad);
        if (relativeAngle > totalWheelSpanRad / 2) {
          relativeAngle -= totalWheelSpanRad;
        } else if (relativeAngle < -totalWheelSpanRad / 2) {
          relativeAngle += totalWheelSpanRad;
        }

        const cardAngleDeg = (relativeAngle * 180) / Math.PI;

        // X coordinate along circle width
        const x = R * Math.sin(relativeAngle);

        // Y Arc Offset (convex curve: center cards high at Y=0, side cards curve down with positive Y)
        const y = R * (1 - Math.cos(relativeAngle)) * 0.72;

        // Scale & Opacity based on distance from center apex
        const distRatio = Math.abs(x) / (stageWidth * 0.65);
        const opacity = Math.max(0, 1 - Math.pow(distRatio, 2.8));
        const scale = Math.max(0.78, 1 - distRatio * 0.16);

        // Apply smooth 3D rotation along the circular arc
        card.style.transform =
          'translate3d(' + x.toFixed(2) + 'px, ' + y.toFixed(2) + 'px, 0px) ' +
          'rotate(' + cardAngleDeg.toFixed(2) + 'deg) ' +
          'scale(' + scale.toFixed(3) + ')';

        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = Math.round(1000 - Math.abs(x));
      });
    }

    // Scroll-driven animation mapping
    function onScroll() {
      if (!isIntersecting || isDragging) return;
      const rect = section.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      // Calculate scroll progress through the section
      const sectionCenter = rect.top + rect.height / 2;
      const screenCenter = windowHeight / 2;
      const distFromCenter = (screenCenter - sectionCenter) / (windowHeight * 0.8);
      const clampedDist = Math.max(-1.5, Math.min(1.5, distFromCenter));

      // Map scroll position to continuous smooth arc wheel rotation
      targetAngle = (clampedDist * 40 * Math.PI) / 180;
    }

    // Animation Render Loop (requestAnimationFrame)
    function renderLoop() {
      if (isAutoRotate && !isDragging && Math.abs(targetAngle - currentAngle) < 0.001) {
        targetAngle -= 0.0006; // Ambient continuous rotation
      }

      // High-precision smooth interpolation (lerp)
      currentAngle += (targetAngle - currentAngle) * 0.09;

      updateCardPositions();
      animFrameId = requestAnimationFrame(renderLoop);
    }

    // Intersection Observer
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          isIntersecting = entry.isIntersecting;
          if (isIntersecting) {
            onScroll();
          }
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(section);

    // Pointer & Touch Drag Events
    function onPointerDown(e) {
      isDragging = true;
      startX = e.pageX || (e.touches && e.touches[0].pageX) || 0;
      startAngle = targetAngle;
      stage.classList.add('cas-dragging');
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      const currentX = e.pageX || (e.touches && e.touches[0].pageX) || 0;
      const diffX = currentX - startX;
      targetAngle = startAngle + diffX * 0.0028;
    }

    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
      stage.classList.remove('cas-dragging');
    }

    stage.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);

    stage.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('touchend', onPointerUp);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateCardPositions, { passive: true });

    section._cleanup = function() {
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('touchend', onPointerUp);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateCardPositions);
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      delete section.dataset.casInitialized;
    };

    // Initial positioning render
    updateCardPositions();
    animFrameId = requestAnimationFrame(renderLoop);
  }

  function loadAllSections() {
    document.querySelectorAll('.cas-section').forEach(initCurvedArcCarousel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const cas = e.target.querySelector('.cas-section') || (e.target.classList.contains('cas-section') ? e.target : null);
      if (cas) initCurvedArcCarousel(cas);
    }
  });

  document.addEventListener('shopify:section:unload', function (e) {
    document.querySelectorAll('.cas-section').forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
