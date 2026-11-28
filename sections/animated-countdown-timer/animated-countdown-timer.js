(function() {
  function initCountdownTimer(block) {
    if (block.dataset.initialized === 'true') return;
    block.dataset.initialized = 'true';

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          block.classList.add('act-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    observer.observe(block);

    const timerContainer = block.querySelector('.act-timer');
    if (!timerContainer) return;

    const endDateStr = timerContainer.dataset.endDate;
    if (!endDateStr) return;

    const targetDate = new Date(endDateStr.replace(/-/g, '/')); 
    if (isNaN(targetDate.getTime())) {
      console.error('Invalid Date Format in Animated Countdown Timer. Expected: YYYY-MM-DD HH:MM:SS');
      return;
    }

    let intervalId = null;

    function updateCard(unitName, valStr) {
      const finalVal = valStr.padStart(2, '0');
      const firstDigit = finalVal[0];
      const secondDigit = finalVal[1];

      updateDigit(block.querySelector(`.act-${unitName} .act-digit-1`), firstDigit);
      updateDigit(block.querySelector(`.act-${unitName} .act-digit-2`), secondDigit);
    }

    function updateDigit(cardEl, newVal) {
      if (!cardEl) return;
      const topNum = cardEl.querySelector('.act-card-top .act-digit-num');
      const botNum = cardEl.querySelector('.act-card-bot .act-digit-num');
      
      const currentVal = topNum.textContent;
      if (currentVal === newVal) return;

      const flapTop = document.createElement('div');
      flapTop.className = 'act-flap act-flap-top';
      flapTop.innerHTML = `<span class="act-digit-num">${currentVal}</span>`;

      const flapBot = document.createElement('div');
      flapBot.className = 'act-flap act-flap-bot';
      flapBot.innerHTML = `<span class="act-digit-num">${newVal}</span>`;

      cardEl.appendChild(flapTop);
      cardEl.appendChild(flapBot);

      topNum.textContent = newVal;
      flapTop.offsetWidth;
      
      flapTop.classList.add('act-flipping');
      flapBot.classList.add('act-flipping');

      setTimeout(() => {
        botNum.textContent = newVal;
        flapTop.remove();
        flapBot.remove();
      }, 300);
    }

    function updateTimer() {
      const now = new Date().getTime();
      const diff = targetDate.getTime() - now;

      if (diff <= 0) {
        block.classList.add('act--expired');
        clearInterval(intervalId);
        return;
      }

      if (diff < 3600000) {
        block.classList.add('act--fire');
      } else {
        block.classList.remove('act--fire');
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      const hasDays = block.querySelector('.act-days');
      if (hasDays) {
        updateCard('days', String(days));
        updateCard('hours', String(hours));
      } else {
        const totalHours = hours + (days * 24);
        updateCard('hours', String(totalHours));
      }

      updateCard('mins', String(mins));
      updateCard('secs', String(secs));
    }

    updateTimer();
    intervalId = setInterval(updateTimer, 1000);
    block.dataset.timerId = intervalId;
  }

  function initAll() {
    document.querySelectorAll('.act-wrap').forEach(initCountdownTimer);
  }

  function cleanup(event) {
    const sectionId = event.detail.sectionId;
    const sectionWrap = document.querySelector(`#act-${sectionId}`);
    if (sectionWrap && sectionWrap.dataset.timerId) {
      clearInterval(Number(sectionWrap.dataset.timerId));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:section:unload', cleanup);
})();
