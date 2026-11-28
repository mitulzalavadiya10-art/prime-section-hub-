// Luxury Countdown Hero — Animated Countdown Timer
(function () {
  'use strict';

  function pad(n) {
    return String(Math.max(0, n)).padStart(2, '0');
  }

  /**
   * Animate a number element: slide old value out, set new value, slide in.
   */
  function animateNum(el, newVal) {
    if (!el) return;
    const current = el.textContent.trim();
    if (current === newVal) return;

    // Remove any ongoing animation classes
    el.classList.remove('lch-in', 'lch-out');

    // Force reflow to restart animation
    void el.offsetWidth;

    // Slide out
    el.classList.add('lch-out');

    setTimeout(function () {
      el.textContent = newVal;
      el.classList.remove('lch-out');
      void el.offsetWidth;
      el.classList.add('lch-in');

      setTimeout(function () {
        el.classList.remove('lch-in');
      }, 240);
    }, 200);
  }

  function initTimer(timerEl) {
    var sectionId = timerEl.id.replace('lchTimer-', '');
    var endStr    = timerEl.dataset.end;
    if (!endStr) return;

    var endTime = new Date(endStr).getTime();
    if (isNaN(endTime)) return;

    var dEl = document.getElementById('lch-d-' + sectionId);
    var hEl = document.getElementById('lch-h-' + sectionId);
    var mEl = document.getElementById('lch-m-' + sectionId);
    var sEl = document.getElementById('lch-s-' + sectionId);

    if (!dEl || !hEl || !mEl || !sEl) return;

    var timeoutId = null;

    function tick() {
      var now  = Date.now();
      var diff = endTime - now;

      if (diff <= 0) {
        animateNum(dEl, '00');
        animateNum(hEl, '00');
        animateNum(mEl, '00');
        animateNum(sEl, '00');
        return; // Stop ticking
      }

      var days  = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var mins  = Math.floor((diff % 3600000) / 60000);
      var secs  = Math.floor((diff % 60000) / 1000);

      animateNum(dEl, pad(days));
      animateNum(hEl, pad(hours));
      animateNum(mEl, pad(mins));
      animateNum(sEl, pad(secs));

      // Schedule next tick aligned to the next second boundary
      var msUntilNextSec = 1000 - (now % 1000);
      timeoutId = setTimeout(tick, msUntilNextSec);
    }

    tick();

    // Cleanup on Shopify section unload
    timerEl.addEventListener('shopify:section:unload', function () {
      if (timeoutId) clearTimeout(timeoutId);
    });
  }

  function initAll() {
    document.querySelectorAll('.lch-timer').forEach(initTimer);
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // Shopify Theme Editor live reload support
  document.addEventListener('shopify:section:load', function (e) {
    var section = e.target.querySelector('.lch-timer');
    if (section) initTimer(section);
  });
})();
