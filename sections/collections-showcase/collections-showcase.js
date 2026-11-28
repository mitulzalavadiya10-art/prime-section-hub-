/*
  Prime Section Hub - Collections Showcase Javascript
  Smooth arrow navigation for the collection slider.
*/
(function () {
  function initCollectionsShowcase(track) {
    if (!track) return;
    if (track.dataset.csInit === 'true') return;
    track.dataset.csInit = 'true';

    var wrap = track.closest('.cs-slider-wrap');
    if (!wrap) return;

    var prevBtn = wrap.querySelector('.cs-arrow-prev');
    var nextBtn = wrap.querySelector('.cs-arrow-next');

    function updateArrows() {
      if (!prevBtn || !nextBtn) return;
      var atStart = track.scrollLeft <= 2;
      var atEnd   = Math.ceil(track.scrollLeft) >= track.scrollWidth - track.clientWidth - 2;
      prevBtn.classList.toggle('cs-hidden', atStart);
      nextBtn.classList.toggle('cs-hidden', atEnd);
    }

    track.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows, { passive: true });
    setTimeout(updateArrows, 120);

    track._cleanup = function() {
      track.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
      delete track.dataset.csInit;
    };

    function scrollByPage(dir) {
      track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: 'smooth' });
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { scrollByPage(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { scrollByPage(1); });
  }

  function initAll() {
    document.querySelectorAll('[id^="CsTrack-"]').forEach(initCollectionsShowcase);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('[id^="CsTrack-"]').forEach(function(track) {
      if (track._cleanup) track._cleanup();
    });
  });
})();
