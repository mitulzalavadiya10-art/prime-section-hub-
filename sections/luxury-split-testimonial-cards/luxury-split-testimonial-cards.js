/**
 * Luxury Split Testimonial Cards Script
 * Prime Section Hub
 * Handles 1-row smooth horizontal slider scrolling with navigation arrows.
 */

(function () {
  function initSplitTestimonial(sectionEl) {
    if (!sectionEl) return;

    const track = sectionEl.querySelector('.lstc-track');
    const prevBtn = sectionEl.querySelector('.lstc-nav-prev');
    const nextBtn = sectionEl.querySelector('.lstc-nav-next');

    if (!track) return;

    function scrollTrack(direction) {
      const card = track.querySelector('.lstc-card');
      const cardWidth = card ? card.offsetWidth + 20 : 380;
      const amount = direction === 'next' ? cardWidth : -cardWidth;
      track.scrollBy({ left: amount, behavior: 'smooth' });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function (e) {
        e.preventDefault();
        scrollTrack('prev');
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function (e) {
        e.preventDefault();
        scrollTrack('next');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lstc-section').forEach(initSplitTestimonial);
  });

  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lstc-section');
    if (section) initSplitTestimonial(section);
  });
})();
