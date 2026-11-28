/* Luxury Deals Countdown JavaScript */
function initLdcTimers() {
  const timerContainers = document.querySelectorAll('[data-ldc-timer]');
  if (!timerContainers.length) return;

  timerContainers.forEach((container) => {
    if (container.getAttribute('data-ldc-initialized') === 'true') return;
    container.setAttribute('data-ldc-initialized', 'true');

    const rawDate = container.getAttribute('data-end-date') || '';
    const rawTime = container.getAttribute('data-end-time') || '23:59';

    const daysEl = container.querySelector('[data-ldc-days]');
    const hoursEl = container.querySelector('[data-ldc-hours]');
    const minsEl = container.querySelector('[data-ldc-mins]');
    const secsEl = container.querySelector('[data-ldc-secs]');

    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    let targetTimestamp;

    // Parse target date safely
    if (rawDate && rawDate.trim() !== '') {
      const cleanDate = rawDate.trim();
      const parts = cleanDate.split('-');
      const timeParts = rawTime.split(':');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const hours = parseInt(timeParts[0] || '23', 10);
        const mins = parseInt(timeParts[1] || '59', 10);
        targetTimestamp = new Date(year, month, day, hours, mins, 0).getTime();
      } else {
        targetTimestamp = new Date(`${cleanDate}T${rawTime}:00`).getTime();
      }
    }

    // Fallback: If date is missing, invalid, or in the past, set countdown to 3 days from now
    if (!targetTimestamp || isNaN(targetTimestamp) || targetTimestamp <= Date.now()) {
      targetTimestamp = Date.now() + (3 * 24 * 60 * 60 * 1000) + (7 * 60 * 60 * 1000) + (14 * 60 * 1000);
    }

    function updateTimer() {
      const now = Date.now();
      const diff = targetTimestamp - now;

      if (diff <= 0) {
        daysEl.textContent = '00';
        hoursEl.textContent = '00';
        minsEl.textContent = '00';
        secsEl.textContent = '00';
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      daysEl.textContent = String(days).padStart(2, '0');
      hoursEl.textContent = String(hours).padStart(2, '0');
      minsEl.textContent = String(mins).padStart(2, '0');
      secsEl.textContent = String(secs).padStart(2, '0');
    }

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);
    container.setAttribute('data-interval-id', intervalId);
  });
}

// Immediate execution & DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLdcTimers);
} else {
  initLdcTimers();
}

// Support Shopify Theme Editor dynamic re-rendering
if (typeof window !== 'undefined') {
  document.addEventListener('shopify:section:load', function (e) {
    const timer = e.target.querySelector('[data-ldc-timer]');
    if (timer) {
      timer.removeAttribute('data-ldc-initialized');
      initLdcTimers();
    }
  });
  document.addEventListener('shopify:section:select', initLdcTimers);
  document.addEventListener('shopify:section:unload', function (e) {
    const timers = document.querySelectorAll('[data-ldc-timer]');
    timers.forEach(function (container) {
      const id = container.getAttribute('data-interval-id');
      if (id) clearInterval(parseInt(id, 10));
      container.removeAttribute('data-ldc-initialized');
    });
  });
}
