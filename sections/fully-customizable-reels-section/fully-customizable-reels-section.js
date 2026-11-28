function initCustomReels(wrapper) {
  if (!wrapper || wrapper.dataset.crInited === "true") return;
  wrapper.dataset.crInited = "true";

  const blocks = wrapper.querySelectorAll('.cr-item-block');
  const modal = wrapper.querySelector('.cr-modal-bg');
  const modalInner = wrapper.querySelector('.cr-modal-inner');
  const closeBtn = wrapper.querySelector('.cr-close-btn');
  const videoPlayer = wrapper.querySelector('.cr-modal-video-area video');
  const prodBox = wrapper.querySelector('.cr-product-area');
  const prodImg = wrapper.querySelector('.cr-product-img');
  const prodTitle = wrapper.querySelector('.cr-product-name');
  const prodPrice = wrapper.querySelector('.cr-product-price');
  const prodLink = wrapper.querySelector('.cr-shop-link');
  const slider = wrapper.querySelector('.cr-slider');
  const btnPrev = wrapper.querySelector('.cr-prev');
  const btnNext = wrapper.querySelector('.cr-next');

  if (btnPrev && btnNext && slider) {
    const itemSize = parseInt(slider.getAttribute('data-item-size') || 130);
    const gap = parseInt(slider.getAttribute('data-gap') || 15);
    const scrollAmount = itemSize + gap;
    
    btnPrev.addEventListener('click', () => slider.scrollBy({ left: -scrollAmount, behavior: 'smooth' }));
    btnNext.addEventListener('click', () => slider.scrollBy({ left: scrollAmount, behavior: 'smooth' }));
  }

  blocks.forEach(block => {
    block.addEventListener('click', function() {
      const vUrl = this.getAttribute('data-video-url');
      const pTitle = this.getAttribute('data-product-title');
      const pPrice = this.getAttribute('data-product-price');
      const pImg = this.getAttribute('data-product-image');
      const pUrl = this.getAttribute('data-product-url');

      if (videoPlayer) {
        videoPlayer.src = vUrl;
      }

      if (pTitle && pTitle !== "" && prodBox && modalInner) {
        prodBox.style.display = 'flex';
        modalInner.classList.remove('cr-no-product');
        if (prodImg) prodImg.src = pImg;
        if (prodTitle) prodTitle.textContent = pTitle;
        if (prodPrice) prodPrice.textContent = pPrice;
        if (prodLink) prodLink.href = pUrl;
      } else if (prodBox && modalInner) {
        prodBox.style.display = 'none'; 
        modalInner.classList.add('cr-no-product');
      }

      if (modal) {
        modal.classList.add('cr-active');
      }
      if (videoPlayer) {
        videoPlayer.play().catch(() => {});
      }
    });
  });

  const closeModal = () => {
    if (modal) modal.classList.remove('cr-active');
    if (videoPlayer) {
      videoPlayer.pause();
      videoPlayer.src = "";
    }
  };

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', function(e) {
      if (e.target === modal) closeModal();
    });
  }
}

function initAllCustomReels() {
  const wrappers = document.querySelectorAll('[id^="cr-wrapper-"]');
  wrappers.forEach(wrapper => initCustomReels(wrapper));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAllCustomReels);
} else {
  initAllCustomReels();
}

document.addEventListener('shopify:section:load', function(e) {
  const wrapper = e.target.querySelector('[id^="cr-wrapper-"]');
  if (wrapper) initCustomReels(wrapper);
});
