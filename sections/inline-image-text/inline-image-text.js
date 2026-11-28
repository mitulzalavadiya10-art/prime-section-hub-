/**
 * Inline Image Text — Scroll-triggered entrance animation controller
 * Uses IntersectionObserver for performant scroll-driven animations
 */
(function () {
  'use strict';

  function initInlineImageText() {
    const sections = document.querySelectorAll('.iit-section');

    if (!sections.length) return;

    // Use IntersectionObserver if available (all modern browsers)
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('iit-visible');
              observer.unobserve(entry.target); // Only trigger once
            }
          });
        },
        {
          threshold: 0.15,
          rootMargin: '0px 0px -60px 0px'
        }
      );

      sections.forEach((section) => {
        observer.observe(section);
      });
    } else {
      // Fallback: show all immediately for older browsers
      sections.forEach((section) => {
        section.classList.add('iit-visible');
      });
    }
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInlineImageText);
  } else {
    initInlineImageText();
  }

  // Re-init when Shopify Theme Editor reloads a section
  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target && e.target.querySelector('.iit-section');
    if (section) {
      // Remove and re-add visible class after short delay for re-animation
      section.classList.remove('iit-visible');
      setTimeout(() => section.classList.add('iit-visible'), 100);
    }
  });
})();
