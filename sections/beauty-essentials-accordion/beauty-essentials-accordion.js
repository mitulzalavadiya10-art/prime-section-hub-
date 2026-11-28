/* Beauty Essentials Accordion JavaScript */
(function () {
  function initBeautyEssentialsAccordion(section) {
    if (!section) return;

    const accordionItems = section.querySelectorAll('.bea-accordion-item');

    accordionItems.forEach(item => {
      const trigger = item.querySelector('.js-bea-acc-trigger');
      if (!trigger) return;

      trigger.addEventListener('click', function (e) {
        e.preventDefault();

        const isActive = item.classList.contains('is-active');

        // Close all other items in this section
        accordionItems.forEach(otherItem => {
          if (otherItem !== item) {
            otherItem.classList.remove('is-active');
          }
        });

        // Toggle current item
        if (!isActive) {
          item.classList.add('is-active');
        }
      });
    });

    // Video Modal Handlers
    const playBtn = section.querySelector('.js-bea-play-btn');
    const modal = document.querySelector('.js-bea-video-modal');

    if (playBtn && modal) {
      const videoContainer = modal.querySelector('.js-bea-video-container');
      const closeBtns = modal.querySelectorAll('.js-bea-modal-close');

      playBtn.addEventListener('click', function () {
        const videoUrl = playBtn.dataset.videoUrl;
        if (!videoUrl) return;

        let embedHtml = '';
        if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
          let videoId = '';
          if (videoUrl.includes('youtu.be')) {
            videoId = videoUrl.split('/').pop().split('?')[0];
          } else {
            const urlParams = new URLSearchParams(new URL(videoUrl).search);
            videoId = urlParams.get('v') || '';
          }
          embedHtml = `<iframe src="https://www.youtube.com/embed/${videoId}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
        } else if (videoUrl.includes('vimeo.com')) {
          const videoId = videoUrl.split('/').pop().split('?')[0];
          embedHtml = `<iframe src="https://player.vimeo.com/video/${videoId}?autoplay=1" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
        } else {
          embedHtml = `<video src="${videoUrl}" controls autoplay></video>`;
        }

        if (videoContainer) {
          videoContainer.innerHTML = embedHtml;
        }
        modal.classList.add('is-open');
      });

      closeBtns.forEach(btn => {
        btn.addEventListener('click', function () {
          modal.classList.remove('is-open');
          if (videoContainer) {
            videoContainer.innerHTML = '';
          }
        });
      });
    }
  }

  // DOM Content Loaded
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.bea-section').forEach(initBeautyEssentialsAccordion);
  });

  // Shopify Theme Customizer events
  document.addEventListener('shopify:section:load', function (e) {
    initBeautyEssentialsAccordion(e.target);
  });

  document.addEventListener('shopify:block:select', function (e) {
    const block = e.target;
    const section = block.closest('.bea-section');
    if (!section) return;

    const items = section.querySelectorAll('.bea-accordion-item');
    items.forEach(item => item.classList.remove('is-active'));
    block.classList.add('is-active');
  });
})();
