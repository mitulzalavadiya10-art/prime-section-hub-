/**
 * Product Video Showcase JavaScript
 */
(function() {
  'use strict';

  function initProductVideoShowcase(sectionEl) {
    if (!sectionEl || sectionEl.dataset.pvsInitialized === 'true') return;
    sectionEl.dataset.pvsInitialized = 'true';

    const slider = sectionEl.querySelector('.pvs-slider');
    const prevBtn = sectionEl.querySelector('.pvs-arrow--prev');
    const nextBtn = sectionEl.querySelector('.pvs-arrow--next');
    const modal = sectionEl.querySelector('.pvs-modal');
    const modalVideo = sectionEl.querySelector('.pvs-modal-video');
    const modalClose = sectionEl.querySelector('.pvs-modal-close');
    const modalTitle = sectionEl.querySelector('.pvs-modal-title');
    const modalProductBtn = sectionEl.querySelector('.pvs-modal-product-btn');

    // Arrow Navigation
    if (slider) {
      if (prevBtn) {
        prevBtn.addEventListener('click', function(e) {
          e.preventDefault();
          const cardWidth = slider.querySelector('.pvs-card')?.offsetWidth || 300;
          slider.scrollBy({ left: -(cardWidth + 16), behavior: 'smooth' });
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', function(e) {
          e.preventDefault();
          const cardWidth = slider.querySelector('.pvs-card')?.offsetWidth || 300;
          slider.scrollBy({ left: cardWidth + 16, behavior: 'smooth' });
        });
      }
    }

    // Modal Video Triggering
    const cards = sectionEl.querySelectorAll('.pvs-card');
    cards.forEach(function(card) {
      card.addEventListener('click', function() {
        const videoUrl = card.dataset.videoUrl;
        const title = card.dataset.title || '';
        const productUrl = card.dataset.productUrl || '';

        if (modal) {
          if (modalTitle) modalTitle.textContent = title;
          if (modalProductBtn) {
            if (productUrl && productUrl !== '#') {
              modalProductBtn.href = productUrl;
              modalProductBtn.style.display = 'inline-flex';
            } else {
              modalProductBtn.style.display = 'none';
            }
          }
          if (modalVideo && videoUrl) {
            modalVideo.src = videoUrl;
            modalVideo.play().catch(function() {});
          }
          modal.classList.add('pvs-modal--open');
          document.body.style.overflow = 'hidden';
        }
      });
    });

    // Close Modal
    function closeModal() {
      if (modal) {
        modal.classList.remove('pvs-modal--open');
        if (modalVideo) {
          modalVideo.pause();
          modalVideo.src = '';
        }
        document.body.style.overflow = '';
      }
    }

    if (modalClose) {
      modalClose.addEventListener('click', closeModal);
    }
    if (modal) {
      modal.addEventListener('click', function(e) {
        if (e.target === modal) {
          closeModal();
        }
      });
    }
  }

  function initAll() {
    document.querySelectorAll('.pvs-section').forEach(initProductVideoShowcase);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function(event) {
      const section = event.target.querySelector('.pvs-section');
      if (section) initProductVideoShowcase(section);
    });
    document.addEventListener('shopify:section:unload', function() {
      document.body.style.overflow = '';
    });
  }
})();
