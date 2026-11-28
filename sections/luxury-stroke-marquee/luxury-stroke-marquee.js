/**
 * Editorial Stroke Marquee Section Script
 * Handles Shopify theme customizer events and dynamic loop updates.
 */

(function () {
  function initMarquee(sectionEl) {
    if (!sectionEl) return;
    // CSS-based pure continuous hardware-accelerated animation
    const track = sectionEl.querySelector('.lsm-track');
    if (track) {
      track.style.animationPlayState = 'running';
    }
  }

  // Initialize on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lsm-section').forEach(initMarquee);
  });

  // Shopify Theme Editor Live Reload support
  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lsm-section');
    if (section) initMarquee(section);
  });
})();
