(function() {
  function initParallax() {
    const sections = document.querySelectorAll('.lsp-wrap');
    sections.forEach(section => {
      const imageBox = section.querySelector('.lsp-image-box');
      const imgBack = section.querySelector('.lsp-img-back-wrapper');
      const imgFront = section.querySelector('.lsp-img-front-wrapper');
      if (!imageBox || !imgBack || !imgFront) return;

      const intensity = parseFloat(imageBox.dataset.parallaxIntensity) || 6;
      
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            section.classList.add('lsp-animated');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      observer.observe(section);

      let ticking = false;
      function updateParallax() {
        if (window.innerWidth <= 768) {
          imgBack.style.transform = '';
          imgFront.style.transform = '';
          return;
        }

        const rect = section.getBoundingClientRect();
        const viewportHeight = window.innerHeight;

        if (rect.top < viewportHeight && rect.bottom > 0) {
          const totalDist = viewportHeight + rect.height;
          const scrolled = viewportHeight - rect.top;
          const percentage = scrolled / totalDist;

          const backShift = (percentage - 0.5) * intensity * -36;
          const backScale = 1.08 + (percentage - 0.5) * -0.06;

          const frontShift = (percentage - 0.5) * intensity * 24;
          const frontScale = 1.02 + (percentage - 0.5) * 0.06;

          imgBack.style.transform = `translateY(${backShift}px) scale(${backScale})`;
          imgFront.style.transform = `translateY(${frontShift}px) scale(${frontScale})`;
        }
      }

      if (!section._parallaxScrollBound) {
        section._parallaxScrollBound = true;
        const scrollHandler = () => {
          if (!ticking) {
            window.requestAnimationFrame(() => {
              updateParallax();
              ticking = false;
            });
            ticking = true;
          }
        };
        section._parallaxHandler = scrollHandler;
        window.addEventListener('scroll', scrollHandler, { passive: true });
      }

      updateParallax();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initParallax);
  } else {
    initParallax();
  }

  if (typeof Shopify !== 'undefined' && Shopify.designMode) {
    document.addEventListener('shopify:section:load', initParallax);
    document.addEventListener('shopify:section:select', initParallax);
    document.addEventListener('shopify:section:unload', (e) => {
      document.querySelectorAll('.lsp-wrap').forEach(section => {
        if (section._parallaxHandler) {
          window.removeEventListener('scroll', section._parallaxHandler);
          delete section._parallaxHandler;
          delete section._parallaxScrollBound;
        }
      });
    });
  }
})();
