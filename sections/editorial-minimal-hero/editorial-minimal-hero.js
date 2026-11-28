(function() {
  function initHeroAnimation() {
    const heroSections = document.querySelectorAll('[id^="emh-section-"]');
    if (!heroSections.length) return;

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('emh-loaded');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.15 });

      heroSections.forEach(sec => observer.observe(sec));
    } else {
      heroSections.forEach(sec => sec.classList.add('emh-loaded'));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeroAnimation);
  } else {
    initHeroAnimation();
  }
})();
