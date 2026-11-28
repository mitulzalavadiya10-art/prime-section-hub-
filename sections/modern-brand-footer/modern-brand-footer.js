/* Modern Brand Footer Interactive Scripts */
(function () {
  'use strict';

  function initModernBrandFooter() {
    const footers = document.querySelectorAll('.mbf-section');
    if (!footers.length) return;

    footers.forEach((footer) => {
      const accordionHeaders = footer.querySelectorAll('.mbf-accordion-header');
      accordionHeaders.forEach((header) => {
        if (header.dataset.accordionInit) return;
        header.dataset.accordionInit = 'true';

        header.addEventListener('click', function (e) {
          if (window.innerWidth > 768) return;
          e.preventDefault();
          const item = header.closest('.mbf-accordion-item');
          if (!item) return;

          const isOpen = item.classList.contains('is-open');
          
          const siblings = footer.querySelectorAll('.mbf-accordion-item');
          siblings.forEach((sib) => {
            if (sib !== item) {
              sib.classList.remove('is-open');
              const sibHeader = sib.querySelector('.mbf-accordion-header');
              if (sibHeader) sibHeader.setAttribute('aria-expanded', 'false');
            }
          });

          item.classList.toggle('is-open', !isOpen);
          header.setAttribute('aria-expanded', (!isOpen).toString());
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initModernBrandFooter);
  } else {
    initModernBrandFooter();
  }

  document.addEventListener('shopify:section:load', initModernBrandFooter);
})();
