/**
 * Top Selling Products Tabbed Showcase Script
 * Handles tab switching, responsive sliding, image flip on touch, and instant AJAX Add-to-Cart.
 */

(function () {
  function initTabbedShowcase(sectionEl) {
    if (!sectionEl) return;

    // 1. Tab Switching
    const tabButtons = sectionEl.querySelectorAll('.tsp-tab-btn');
    const tabPanes = sectionEl.querySelectorAll('.tsp-tab-pane');

    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetId = btn.getAttribute('data-tab-target');

        tabButtons.forEach(function (b) {
          b.classList.remove('tsp-tab-btn--active');
          b.setAttribute('aria-selected', 'false');
        });
        tabPanes.forEach(function (p) {
          p.classList.remove('tsp-tab-pane--active');
        });

        btn.classList.add('tsp-tab-btn--active');
        btn.setAttribute('aria-selected', 'true');

        const activePane = sectionEl.querySelector('#' + targetId);
        if (activePane) {
          activePane.classList.add('tsp-tab-pane--active');
        }
      });
    });

    // 2. Mobile Quick Flip Button (Toggle 2nd image on touch)
    const flipButtons = sectionEl.querySelectorAll('.tsp-mobile-flip-btn');
    flipButtons.forEach(function (flipBtn) {
      flipBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        const mediaWrap = flipBtn.closest('.tsp-card-media-wrap');
        if (mediaWrap) {
          mediaWrap.classList.toggle('is-flipped');
        }
      });
    });

    // 3. AJAX Add To Cart
    const atcButtons = sectionEl.querySelectorAll('.tsp-atc-btn');
    atcButtons.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        const variantId = btn.getAttribute('data-variant-id');
        if (!variantId) return;

        const textSpan = btn.querySelector('.tsp-atc-text') || btn;
        const originalText = textSpan.textContent;

        textSpan.textContent = 'Adding...';
        btn.disabled = true;

        fetch('/cart/add.js', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            id: variantId,
            quantity: 1,
          }),
        })
          .then(function (res) {
            return res.json();
          })
          .then(function (data) {
            textSpan.textContent = 'Added ✓';
            setTimeout(function () {
              textSpan.textContent = originalText;
              btn.disabled = false;
            }, 1800);

            // Trigger theme cart updates
            document.documentElement.dispatchEvent(
              new CustomEvent('cart:refresh', { bubbles: true })
            );
            document.dispatchEvent(
              new CustomEvent('cart:update', { detail: { cart: data } })
            );
          })
          .catch(function (err) {
            console.error('[ATC Error]', err);
            textSpan.textContent = originalText;
            btn.disabled = false;
          });
      });
    });
  }

  // Initialize on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.tsp-section').forEach(initTabbedShowcase);
  });

  // Shopify Theme Editor live reload support
  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.tsp-section');
    if (section) initTabbedShowcase(section);
  });
})();
