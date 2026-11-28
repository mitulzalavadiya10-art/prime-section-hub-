(function() {
  function initHoverShowcase() {
    const sections = document.querySelectorAll('.his-wrap');
    
    sections.forEach(section => {
      if (section.dataset.initialized) return;
      section.dataset.initialized = 'true';

      const menuItems = section.querySelectorAll('.his-menu-item');
      const imgWraps = section.querySelectorAll('.his-img-wrap');
      const quoteWraps = section.querySelectorAll('.his-quote-wrap');
      if (menuItems.length === 0) return;

      // 1. Intersection Observer / Design Mode Trigger for Load Animations
      if (window.Shopify && window.Shopify.designMode) {
        section.classList.add('his-animated');
      } else {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              section.classList.add('his-animated');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: 0.05 });
        observer.observe(section);
      }

      // 2. Hover Event Handlers
      menuItems.forEach(item => {
        item.addEventListener('mouseenter', () => {
          const index = item.dataset.index;
          const targetColor = item.dataset.bgColor;

          // Highlight the active link
          menuItems.forEach(menuLink => {
            menuLink.classList.remove('active');
          });
          item.classList.add('active');

          // Transition to the matching image using active/was-active layers to ensure zero-flicker crossfade
          imgWraps.forEach(wrap => {
            if (wrap.dataset.imageIndex === index) {
              wrap.classList.remove('was-active');
              wrap.classList.add('active');
            } else if (wrap.classList.contains('active')) {
              wrap.classList.remove('active');
              wrap.classList.add('was-active');
            } else {
              wrap.classList.remove('was-active');
              wrap.classList.remove('active');
            }
          });

          // Transition to the matching quote text
          quoteWraps.forEach(qw => {
            if (qw.dataset.quoteIndex === index) {
              qw.classList.add('active');
            } else {
              qw.classList.remove('active');
            }
          });

          // Transition the section background color smoothly
          if (targetColor) {
            section.style.setProperty('--bg-color', targetColor);
          }
        });
      });

      // Optional: Mouseleave the section wrap resets to default or keeps last active.
      // Keeping last active is preferred for cleaner user focus, so we do not reset.
    });
  }

  // Init on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHoverShowcase);
  } else {
    initHoverShowcase();
  }

  // Shopify Editor sync support
  document.addEventListener('shopify:section:load', initHoverShowcase);
})();
