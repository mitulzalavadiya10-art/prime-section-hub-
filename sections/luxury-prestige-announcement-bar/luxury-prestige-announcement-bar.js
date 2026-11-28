/**
 * Prestige Luxury Announcement Bar Script
 * Prime Section Hub
 * Handles auto-rotating message ticker slides, arrow navigation, and dismiss close button.
 */

(function () {
  function initPrestigeAnnouncement(sectionEl) {
    if (!sectionEl || sectionEl.dataset.initialized === 'true') return;
    sectionEl.dataset.initialized = 'true';

    const slides = sectionEl.querySelectorAll('.lpab-slide');
    if (slides.length <= 1) return;

    let currentIndex = 0;
    let timer = null;

    const isAutoplay = sectionEl.dataset.autoplay === 'true';
    const speed = parseInt(sectionEl.dataset.speed, 10) || 5000;

    const prevBtn = sectionEl.querySelector('.lpab-prev');
    const nextBtn = sectionEl.querySelector('.lpab-next');
    const closeBtn = sectionEl.querySelector('.lpab-close-btn');

    function goToSlide(index) {
      slides.forEach(function (slide, i) {
        slide.classList.toggle('is-active', i === index);
      });
      currentIndex = index;
    }

    function nextSlide() {
      const nextIndex = (currentIndex + 1) % slides.length;
      goToSlide(nextIndex);
    }

    function prevSlide() {
      const prevIndex = (currentIndex - 1 + slides.length) % slides.length;
      goToSlide(prevIndex);
    }

    function startAutoplay() {
      if (isAutoplay && !timer) {
        timer = setInterval(nextSlide, speed);
      }
    }

    function stopAutoplay() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function (e) {
        e.preventDefault();
        stopAutoplay();
        prevSlide();
        startAutoplay();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function (e) {
        e.preventDefault();
        stopAutoplay();
        nextSlide();
        startAutoplay();
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        stopAutoplay();
        sectionEl.style.display = 'none';
      });
    }

    sectionEl.addEventListener('mouseenter', stopAutoplay);
    sectionEl.addEventListener('mouseleave', startAutoplay);

    startAutoplay();

    sectionEl._cleanup = function() {
      stopAutoplay();
      delete sectionEl.dataset.initialized;
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lpab-section').forEach(initPrestigeAnnouncement);
  });

  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lpab-section');
    if (section) initPrestigeAnnouncement(section);
  });

  document.addEventListener('shopify:section:unload', function () {
    document.querySelectorAll('.lpab-section').forEach(function(sec) {
      if (sec._cleanup) sec._cleanup();
    });
  });
})();
