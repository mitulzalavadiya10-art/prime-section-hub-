/* Arch Category Showcase JavaScript */
function initAchShowcase() {
  const sections = document.querySelectorAll('[data-section-id]');
  if (!sections.length) return;

  sections.forEach((section) => {
    const list = section.querySelector('[data-ach-list]');
    const mainContainer = section.querySelector('[data-ach-main-container]');

    if (!list || !mainContainer) return;
    if (list.getAttribute('data-ach-initialized') === 'true') return;
    list.setAttribute('data-ach-initialized', 'true');

    const items = list.querySelectorAll('.ach-category-item');
    const slides = mainContainer.querySelectorAll('.ach-main-image-slide');

    if (!items.length || !slides.length) return;

    const cleanups = [];

    items.forEach((item) => {
      const targetId = item.getAttribute('data-ach-target');
      const thumb = item.querySelector('.ach-item-thumb');

      function activateItem() {
        items.forEach((el) => {
          el.classList.remove('is-active');
          el.classList.remove('is-hovered');
        });
        slides.forEach((slide) => slide.classList.remove('is-active'));

        item.classList.add('is-active');
        item.classList.add('is-hovered');

        const activeSlide = mainContainer.querySelector(`[data-ach-slide-id="${targetId}"]`);
        if (activeSlide) {
          activeSlide.classList.add('is-active');
        }
      }

      const onMouseEnter = function (e) {
        activateItem();
        if (thumb) {
          const rect = item.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          thumb.style.left = x + 'px';
          thumb.style.top = y + 'px';
        }
      };

      const onMouseMove = function (e) {
        if (thumb) {
          const rect = item.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          thumb.style.left = x + 'px';
          thumb.style.top = y + 'px';
        }
      };

      const onMouseLeave = function () {
        item.classList.remove('is-hovered');
      };

      item.addEventListener('mouseenter', onMouseEnter);
      item.addEventListener('mousemove', onMouseMove);
      item.addEventListener('mouseleave', onMouseLeave);
      item.addEventListener('focus', activateItem);

      cleanups.push(function () {
        item.removeEventListener('mouseenter', onMouseEnter);
        item.removeEventListener('mousemove', onMouseMove);
        item.removeEventListener('mouseleave', onMouseLeave);
        item.removeEventListener('focus', activateItem);
      });
    });

    list._achCleanup = function () {
      cleanups.forEach(function (fn) { fn(); });
      list.removeAttribute('data-ach-initialized');
    };
  });
}

// Immediate execution & DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAchShowcase);
} else {
  initAchShowcase();
}

// Support Shopify Theme Editor dynamic re-rendering & safe unloading
if (typeof window !== 'undefined') {
  document.addEventListener('shopify:section:load', function (e) {
    const list = e.target.querySelector('[data-ach-list]');
    if (list) {
      if (list._achCleanup) list._achCleanup();
      list.removeAttribute('data-ach-initialized');
      initAchShowcase();
    }
  });

  document.addEventListener('shopify:section:select', initAchShowcase);

  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target) {
      const list = e.target.querySelector('[data-ach-list]');
      if (list && list._achCleanup) {
        list._achCleanup();
      }
    }
  });
}
