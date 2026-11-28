/* Botanical Routine Showcase JavaScript */
(function () {
  function initBotanicalRoutineShowcase(section) {
    if (!section) return;

    const routineItems = section.querySelectorAll('.brs-routine-item');
    const imageItems = section.querySelectorAll('.brs-image-item');
    const descEl = section.querySelector('.js-brs-desc');
    const btnEl = section.querySelector('.js-brs-btn');
    const btnTextEl = section.querySelector('.js-brs-btn-text');

    if (!routineItems.length || !imageItems.length) return;

    function activateIndex(index) {
      // Deactivate all list items
      routineItems.forEach(item => item.classList.remove('is-active'));
      // Deactivate all image items
      imageItems.forEach(item => item.classList.remove('is-active'));

      // Activate selected routine item
      const activeRoutineItem = section.querySelector(`.brs-routine-item[data-index="${index}"]`);
      if (activeRoutineItem) {
        activeRoutineItem.classList.add('is-active');

        // Update description if custom description is provided
        const btn = activeRoutineItem.querySelector('.brs-routine-btn');
        if (btn) {
          const customDesc = btn.dataset.desc;
          const customBtnLabel = btn.dataset.btnLabel;
          const customBtnLink = btn.dataset.btnLink;

          if (descEl && customDesc) {
            descEl.classList.add('is-fading');
            setTimeout(() => {
              descEl.textContent = customDesc;
              descEl.classList.remove('is-fading');
            }, 150);
          }

          if (btnTextEl && customBtnLabel) {
            btnTextEl.textContent = customBtnLabel;
          }
          if (btnEl && customBtnLink) {
            btnEl.setAttribute('href', customBtnLink);
          }
        }
      }

      // Activate corresponding image item
      const activeImageItem = section.querySelector(`.brs-image-item[data-index="${index}"]`);
      if (activeImageItem) {
        activeImageItem.classList.add('is-active');
      }
    }

    // Attach click and hover events to routine buttons
    routineItems.forEach(item => {
      const btn = item.querySelector('.brs-routine-btn');
      if (!btn) return;

      const idx = item.getAttribute('data-index');

      btn.addEventListener('click', function (e) {
        e.preventDefault();
        activateIndex(idx);
      });

      btn.addEventListener('mouseenter', function () {
        activateIndex(idx);
      });
    });
  }

  // Initialize on DOM load
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.brs-section').forEach(initBotanicalRoutineShowcase);
  });

  // Theme Customizer support
  document.addEventListener('shopify:section:load', function (e) {
    initBotanicalRoutineShowcase(e.target);
  });

  document.addEventListener('shopify:block:select', function (e) {
    const block = e.target;
    const section = block.closest('.brs-section');
    if (!section) return;

    const blockIndex = block.getAttribute('data-index');
    if (blockIndex !== null) {
      const routineItems = section.querySelectorAll('.brs-routine-item');
      const imageItems = section.querySelectorAll('.brs-image-item');
      routineItems.forEach(item => item.classList.remove('is-active'));
      imageItems.forEach(item => item.classList.remove('is-active'));

      const targetRoutine = section.querySelector(`.brs-routine-item[data-index="${blockIndex}"]`);
      const targetImage = section.querySelector(`.brs-image-item[data-index="${blockIndex}"]`);
      if (targetRoutine) targetRoutine.classList.add('is-active');
      if (targetImage) targetImage.classList.add('is-active');
    }
  });
})();
