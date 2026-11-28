/*
  Prime Section Hub - Floating Mini Reel Javascript
*/
(function() {
  function initFloatingMiniReel(wrapper) {
    if (!wrapper) return;
    const blockId = wrapper.id.replace('fmr-wrapper-', '');
    if (wrapper.dataset.initialized === 'true') return;
    wrapper.dataset.initialized = 'true';

    const widgetBox = wrapper.querySelector('#fmrWidgetBox-' + blockId);
    const modal = wrapper.querySelector('#fmrModal-' + blockId);

    if (widgetBox) {
      const existing = document.body.querySelector('#fmrWidgetBox-' + blockId);
      if (existing && existing !== widgetBox) existing.remove();
      document.body.appendChild(widgetBox);
    }
    if (modal) {
      const existing = document.body.querySelector('#fmrModal-' + blockId);
      if (existing && existing !== modal) existing.remove();
      document.body.appendChild(modal);
    }

    // Query from body since we moved them
    const wb = document.getElementById('fmrWidgetBox-' + blockId);
    const wc = document.getElementById('fmrWidgetClose-' + blockId);
    const wt = document.getElementById('fmrTrigger-' + blockId);
    const m = document.getElementById('fmrModal-' + blockId);
    const mc = document.getElementById('fmrModalCloseBtn-' + blockId);
    const mv = document.getElementById('fmrModalVideo-' + blockId);

    if (wc && wb) {
      wc.onclick = (e) => {
        e.stopPropagation();
        wb.classList.add('fmr-hidden');
        setTimeout(() => { wb.style.display = 'none'; }, 300);
      };
    }

    if (wt && m) {
      wt.onclick = () => {
        m.classList.add('fmr-active');
        if (mv) mv.play().catch(() => {});
      };
    }

    const closeModal = () => {
      if (m) m.classList.remove('fmr-active');
      if (mv) {
        mv.pause();
        mv.currentTime = 0;
      }
    };

    if (mc) mc.onclick = closeModal;
    if (m) {
      m.onclick = (e) => {
        if (e.target === m) closeModal();
      };
    }
  }

  function initAll() {
    document.querySelectorAll('[id^="fmr-wrapper-"]').forEach(initFloatingMiniReel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', (e) => {
    initAll();
  });

  document.addEventListener('shopify:section:unload', (e) => {
    // If floating-mini-reel is unloaded, remove orphaned elements from body
    const wrappers = document.querySelectorAll('[id^="fmr-wrapper-"]');
    // Also remove any widget/modal matching unloaded section
    if (e && e.detail && e.detail.sectionId) {
      const secId = e.detail.sectionId;
      const wb = document.querySelector('#fmrWidgetBox-' + secId);
      if (wb) wb.remove();
      const m = document.querySelector('#fmrModal-' + secId);
      if (m) {
        const mv = m.querySelector('video');
        if (mv) mv.pause();
        m.remove();
      }
    }
  });
})();
