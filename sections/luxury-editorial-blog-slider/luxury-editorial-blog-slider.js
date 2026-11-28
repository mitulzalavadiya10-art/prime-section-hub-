/**
 * Luxury Editorial Blog Slider Script
 * Prime Section Hub
 */

(function () {
  function initBlogSlider(sectionEl) {
    if (!sectionEl) return;

    const track = sectionEl.querySelector('.lebs-track');
    const dots = sectionEl.querySelectorAll('.lebs-dot');

    if (!track || !dots.length) return;

    dots.forEach(function (dot, index) {
      dot.addEventListener('click', function () {
        dots.forEach(function (d) { d.classList.remove('lebs-dot--active'); });
        dot.classList.add('lebs-dot--active');

        const cards = track.querySelectorAll('.lebs-card');
        if (cards[index * 3] || cards[index]) {
          const targetCard = cards[index * 3] || cards[index];
          targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lebs-section').forEach(initBlogSlider);
  });

  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lebs-section');
    if (section) initBlogSlider(section);
  });
})();
