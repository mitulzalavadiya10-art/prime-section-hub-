/*
  Prime Section Hub - Jewelry Reveal Text Javascript
*/
(function() {
  function initJewelryRevealText(element) {
    if (!element) return;
    if (element.dataset.initialized === 'true') return;
    element.dataset.initialized = 'true';

    const textElement = element.querySelector('.js-smooth-text');
    if (!textElement) return;

    const textContent = textElement.innerText.trim();
    const words = textContent.split(/\s+/);
    textElement.innerHTML = '';

    words.forEach(function(word, index) {
      const span = document.createElement('span');
      span.classList.add('word');
      span.style.setProperty('--word-index', index);
      span.innerText = word;
      textElement.appendChild(span);
    });

    const observerOptions = {
      root: null,
      rootMargin: "0px",
      threshold: 0.3
    };

    const observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          element.classList.add('is-visible');
        } else {
          element.classList.remove('is-visible');
        }
      });
    }, observerOptions);

    observer.observe(element);
  }

  function initAll() {
    document.querySelectorAll('.tc-smooth-reveal').forEach(initJewelryRevealText);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', (e) => {
    initAll();
  });
})();
