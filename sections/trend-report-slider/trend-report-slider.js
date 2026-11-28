/*
  Prime Section Hub - Trend Report Slider Javascript
  Smooth arrow navigation and scroll-snap synchronization.
*/
(function () {
  function initTrendReportSlider(track) {
    if (!track) return;
    if (track.dataset.trsInit === 'true') return;
    track.dataset.trsInit = 'true';

    var wrap = track.closest('.trs-slider-wrap');
    if (!wrap) return;

    var prevBtn = wrap.querySelector('.trs-arrow-prev');
    var nextBtn = wrap.querySelector('.trs-arrow-next');

    function updateArrows() {
      if (!prevBtn || !nextBtn) return;
      var atStart = track.scrollLeft <= 2;
      var atEnd   = Math.ceil(track.scrollLeft) >= track.scrollWidth - track.clientWidth - 2;
      prevBtn.classList.toggle('trs-hidden', atStart);
      nextBtn.classList.toggle('trs-hidden', atEnd);
    }

    track.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows, { passive: true });
    setTimeout(updateArrows, 120);

    track._cleanup = function() {
      track.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
      delete track.dataset.trsInit;
    };

    function scrollByPage(dir) {
      track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: 'smooth' });
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { scrollByPage(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { scrollByPage(1); });
  }

  function initAll() {
    document.querySelectorAll('[id^="TrsTrack-"]').forEach(initTrendReportSlider);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('[id^="TrsTrack-"]').forEach(function(track) {
      if (track._cleanup) track._cleanup();
    });
  });
})();
