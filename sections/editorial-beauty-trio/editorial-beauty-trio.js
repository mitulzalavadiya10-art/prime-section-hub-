/* Editorial Beauty Trio JavaScript */
document.addEventListener('DOMContentLoaded', function () {
  const videoTriggers = document.querySelectorAll('[data-video-trigger]');
  const modal = document.querySelector('[data-ebt-modal]');
  const modalContent = document.querySelector('[data-ebt-modal-content]');
  const modalClose = document.querySelector('[data-ebt-modal-close]');

  if (!videoTriggers.length || !modal || !modalContent) return;

  function openModal(videoUrl) {
    if (!videoUrl) return;
    modalContent.innerHTML = `<iframe src="${videoUrl}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    modal.classList.add('is-active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('is-active');
    modalContent.innerHTML = '';
    document.body.style.overflow = '';
  }

  videoTriggers.forEach((trigger) => {
    trigger.addEventListener('click', function () {
      const badge = trigger.querySelector('.ebt-play-badge');
      const videoUrl = badge ? badge.getAttribute('data-video-url') : null;
      openModal(videoUrl);
    });
  });

  if (modalClose) {
    modalClose.addEventListener('click', closeModal);
  }

  modal.addEventListener('click', function (e) {
    if (e.target === modal) closeModal();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal.classList.contains('is-active')) {
      closeModal();
    }
  });

  document.addEventListener('shopify:section:unload', closeModal);
});
