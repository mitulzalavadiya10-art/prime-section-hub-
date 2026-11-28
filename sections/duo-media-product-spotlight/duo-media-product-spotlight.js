/* ── DUO MEDIA SPOTLIGHT JAVASCRIPT ── */
(function () {
  function initDuoMediaSpotlight(container) {
    if (!container) return;

    // 1. Swatches Selection
    const swatchBtns = container.querySelectorAll('.dmps-swatch-btn');
    const colorLabel = container.querySelector('.dmps-selected-color');

    swatchBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        swatchBtns.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        const name = btn.getAttribute('data-color-name');
        if (name && colorLabel) {
          colorLabel.textContent = name;
        }
      });
    });

    // 2. Size Selectors
    const sizeBtns = container.querySelectorAll('.dmps-size-pill');
    const sizeLabel = container.querySelector('.dmps-selected-size');

    sizeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        sizeBtns.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        const name = btn.getAttribute('data-size-name');
        if (name && sizeLabel) {
          sizeLabel.textContent = name;
        }
      });
    });

    // 3. Quantity Picker
    const minusBtn = container.querySelector('.dmps-qty-minus');
    const plusBtn = container.querySelector('.dmps-qty-plus');
    const qtyInput = container.querySelector('.dmps-qty-input');

    if (minusBtn && plusBtn && qtyInput) {
      minusBtn.addEventListener('click', function () {
        let val = parseInt(qtyInput.value, 10) || 1;
        if (val > 1) {
          qtyInput.value = val - 1;
        }
      });

      plusBtn.addEventListener('click', function () {
        let val = parseInt(qtyInput.value, 10) || 1;
        qtyInput.value = val + 1;
      });
    }

    // 4. Social Share Buttons
    const shareBtns = container.querySelectorAll('.dmps-share-btn');
    shareBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const type = btn.getAttribute('data-share');
        const currentUrl = window.location.href;
        if (type === 'facebook') {
          window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(currentUrl), '_blank');
        } else if (type === 'twitter') {
          window.open('https://twitter.com/intent/tweet?url=' + encodeURIComponent(currentUrl), '_blank');
        } else if (type === 'copy') {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(currentUrl).then(function () {
              btn.style.background = '#111';
              btn.style.color = '#fff';
              setTimeout(function () {
                btn.style.background = '';
                btn.style.color = '';
              }, 1200);
            });
          }
        }
      });
    });
  }

  // Initialize on DOM load and Shopify Theme Editor events
  document.addEventListener('DOMContentLoaded', function () {
    const sections = document.querySelectorAll('.dmps-section-wrap');
    sections.forEach(initDuoMediaSpotlight);
  });

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function (e) {
      const container = e.target.querySelector('.dmps-section-wrap');
      if (container) initDuoMediaSpotlight(container);
    });
  }
})();
