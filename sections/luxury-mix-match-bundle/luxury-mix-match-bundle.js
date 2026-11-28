/**
 * Mix & Match Lookbook Bundle Section Script
 * Handles Hotspot <-> Product synchronization, variant selection, single ATC, bundle ATC, and slider controls.
 */

(function () {
  function initMixMatchSection(sectionEl) {
    if (!sectionEl) return;

    // 1. Hotspot <-> Product Synchronization
    const slides = sectionEl.querySelectorAll('.lmm-slide');

    slides.forEach(function (slide) {
      const productItems = slide.querySelectorAll('.lmm-product-item');
      const hotspots = slide.querySelectorAll('.lmm-hotspot');

      // Product hover/touch -> highlight hotspot
      productItems.forEach(function (item) {
        const pinIdx = item.getAttribute('data-pin-index');
        const targetPin = slide.querySelector('.lmm-hotspot[data-pin-index="' + pinIdx + '"]');

        item.addEventListener('mouseenter', function () {
          if (targetPin) targetPin.classList.add('lmm-hotspot--highlighted');
        });
        item.addEventListener('mouseleave', function () {
          if (targetPin) targetPin.classList.remove('lmm-hotspot--highlighted');
        });
      });

      // Hotspot hover/touch -> highlight product
      hotspots.forEach(function (pin) {
        const pinIdx = pin.getAttribute('data-pin-index');
        const targetItem = slide.querySelector('.lmm-product-item[data-pin-index="' + pinIdx + '"]');

        pin.addEventListener('mouseenter', function () {
          if (targetItem) targetItem.classList.add('lmm-product-item--highlighted');
        });
        pin.addEventListener('mouseleave', function () {
          if (targetItem) targetItem.classList.remove('lmm-product-item--highlighted');
        });
        pin.addEventListener('click', function () {
          if (targetItem) {
            targetItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            targetItem.classList.add('lmm-product-item--highlighted');
            setTimeout(function () {
              targetItem.classList.remove('lmm-product-item--highlighted');
            }, 1500);
          }
        });
      });

      // 2. Variant Selector Handler
      slide.querySelectorAll('.lmm-variant-select').forEach(function (select) {
        select.addEventListener('change', function () {
          const selectedOpt = select.options[select.selectedIndex];
          const variantId = selectedOpt.value;
          const price = selectedOpt.getAttribute('data-price');
          const parentItem = select.closest('.lmm-product-item');

          if (parentItem) {
            parentItem.setAttribute('data-variant-id', variantId);
            const priceEl = parentItem.querySelector('.lmm-prod-price');
            if (priceEl && price) priceEl.textContent = price;
            const singleAtc = parentItem.querySelector('.lmm-single-atc-btn');
            if (singleAtc) singleAtc.setAttribute('data-variant-id', variantId);
          }
        });
      });

      // 3. Single Add To Cart
      slide.querySelectorAll('.lmm-single-atc-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          const variantId = btn.getAttribute('data-variant-id');
          if (!variantId) return;

          btn.style.transform = 'scale(0.9)';
          fetch('/cart/add.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ id: variantId, quantity: 1 }),
          })
            .then(function (res) { return res.json(); })
            .then(function (data) {
              btn.style.backgroundColor = '#16a34a';
              setTimeout(function () {
                btn.style.backgroundColor = '';
                btn.style.transform = '';
              }, 1500);
              document.documentElement.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }));
              document.dispatchEvent(new CustomEvent('cart:update', { detail: { cart: data } }));
            })
            .catch(function (err) {
              console.error('[ATC Error]', err);
              btn.style.transform = '';
            });
        });
      });

      // 4. 1-Click "Add All to Cart" Bundle Button
      const bundleBtn = slide.querySelector('.lmm-bundle-btn');
      if (bundleBtn) {
        bundleBtn.addEventListener('click', function (e) {
          e.preventDefault();
          const itemsToAdd = [];

          slide.querySelectorAll('.lmm-product-item').forEach(function (item) {
            const vId = item.getAttribute('data-variant-id');
            if (vId) {
              itemsToAdd.push({ id: parseInt(vId, 10), quantity: 1 });
            }
          });

          if (itemsToAdd.length === 0) return;

          const btnText = bundleBtn.querySelector('.lmm-bundle-btn-text') || bundleBtn;
          const origText = btnText.textContent;
          btnText.textContent = 'Adding Bundle...';
          bundleBtn.disabled = true;

          fetch('/cart/add.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ items: itemsToAdd }),
          })
            .then(function (res) { return res.json(); })
            .then(function (data) {
              btnText.textContent = 'Bundle Added ✓';
              setTimeout(function () {
                btnText.textContent = origText;
                bundleBtn.disabled = false;
              }, 2000);
              document.documentElement.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }));
              document.dispatchEvent(new CustomEvent('cart:update', { detail: { cart: data } }));
            })
            .catch(function (err) {
              console.error('[Bundle ATC Error]', err);
              btnText.textContent = origText;
              bundleBtn.disabled = false;
            });
        });
      }
    });

    // 5. Slider Navigation Controls
    let currentSlide = 0;
    const prevBtn = sectionEl.querySelector('.lmm-nav-prev');
    const nextBtn = sectionEl.querySelector('.lmm-nav-next');

    function showSlide(idx) {
      if (slides.length <= 1) return;
      currentSlide = (idx + slides.length) % slides.length;
      slides.forEach(function (s, i) {
        if (i === currentSlide) {
          s.classList.add('lmm-slide--active');
        } else {
          s.classList.remove('lmm-slide--active');
        }
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        showSlide(currentSlide - 1);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        showSlide(currentSlide + 1);
      });
    }
  }

  // Initialize on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.lmm-section').forEach(initMixMatchSection);
  });

  // Shopify Theme Editor Live Reload support
  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.lmm-section');
    if (section) initMixMatchSection(section);
  });
})();
