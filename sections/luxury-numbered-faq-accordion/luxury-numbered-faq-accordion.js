(function () {
  function initNumberedFaq(section) {
    if (!section || section.dataset.lnfInitialized === 'true') return;
    section.dataset.lnfInitialized = 'true';

    const items = section.querySelectorAll('.lnf-faq-item');
    const imageLayers = section.querySelectorAll('.lnf-img-layer');

    function setActiveImageLayer(targetIndex) {
      if (!imageLayers || imageLayers.length === 0) return;
      imageLayers.forEach(function (layer) {
        const layerIdx = parseInt(layer.dataset.faqIndex, 10);
        if (layerIdx === targetIndex) {
          layer.classList.add('lnf-img-layer--active');
        } else {
          layer.classList.remove('lnf-img-layer--active');
        }
      });
    }

    items.forEach(function (item) {
      const header = item.querySelector('.lnf-faq-header');
      if (!header) return;

      header.addEventListener('click', function () {
        const isActive = item.classList.contains('lnf-faq-item--active');
        const itemIdx = parseInt(item.dataset.faqIndex, 10);

        // Close all other accordion items
        items.forEach(function (otherItem) {
          if (otherItem !== item) {
            otherItem.classList.remove('lnf-faq-item--active');
            const otherHeader = otherItem.querySelector('.lnf-faq-header');
            if (otherHeader) otherHeader.setAttribute('aria-expanded', 'false');
          }
        });

        // Toggle current item
        if (isActive) {
          item.classList.remove('lnf-faq-item--active');
          header.setAttribute('aria-expanded', 'false');
        } else {
          item.classList.add('lnf-faq-item--active');
          header.setAttribute('aria-expanded', 'true');
          setActiveImageLayer(itemIdx);
        }
      });
    });
  }

  function loadAllSections() {
    document.querySelectorAll('.lnf-section').forEach(initNumberedFaq);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAllSections);
  } else {
    loadAllSections();
  }

  document.addEventListener('shopify:section:load', function (e) {
    if (e.target) {
      const lnf = e.target.querySelector('.lnf-section') || (e.target.classList.contains('lnf-section') ? e.target : null);
      if (lnf) initNumberedFaq(lnf);
    }
  });
})();
