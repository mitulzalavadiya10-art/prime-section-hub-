(function () {
  function initCountdownBanner(section) {
    if (!section || section.dataset.lscInitialized === 'true') return;
    section.dataset.lscInitialized = 'true';

    const timerWrap = section.querySelector('.lsc-timer-wrap');
    if (!timerWrap) return;

    const endDateStr = timerWrap.dataset.endDate;
    if (!endDateStr) return;

    // Parse date format YYYY-MM-DD HH:MM:SS or ISO date
    const targetDate = new Date(endDateStr.replace(/-/g, '/'));
    if (isNaN(targetDate.getTime())) return;

    const daysEl = timerWrap.querySelector('.lsc-days');
    const hoursEl = timerWrap.querySelector('.lsc-hours');
    const minsEl = timerWrap.querySelector('.lsc-mins');
    const secsEl = timerWrap.querySelector('.lsc-secs');

    function pad(n) {
      return n < 10 ? '0' + n : '' + n;
    }

    function updateCountdown() {
      const now = new Date().getTime();
      const diff = targetDate.getTime() - now;

      if (diff <= 0) {
        if (daysEl) daysEl.textContent = '00';
        if (hoursEl) hoursEl.textContent = '00';
        if (minsEl) minsEl.textContent = '00';
        if (secsEl) secsEl.textContent = '00';
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      if (daysEl) daysEl.textContent = pad(days);
      if (hoursEl) hoursEl.textContent = pad(hours);
      if (minsEl) minsEl.textContent = pad(mins);
      if (secsEl) secsEl.textContent = pad(secs);
    }

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    section.dataset.lscTimerId = intervalId;
  }

  function loadAllSections() {
    document.querySelectorAll('.lsc-section').forEach(initCountdownBanner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const lsc = e.target.querySelector('.lsc-section') || (e.target.classList.contains('lsc-section') ? e.target : null);
      if (lsc) initCountdownBanner(lsc);
    }
  });

  document.addEventListener('shopify:section:unload', function () {
    document.querySelectorAll('.lsc-section').forEach(function (sec) {
      if (sec.dataset.lscTimerId) {
        clearInterval(parseInt(sec.dataset.lscTimerId, 10));
        delete sec.dataset.lscTimerId;
        delete sec.dataset.lscInitialized;
      }
    });
  });
})();
