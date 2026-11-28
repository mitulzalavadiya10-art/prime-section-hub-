/*
  Prime Section Hub - Photo Review Carousel Javascript
  Handles: prev/next arrows with infinite loop wrap-around (both arrows always active), dot nav, desktop/mobile cards layout, Shopify blocks live edit
*/
(function () {
  function initPRC(wrap) {
    if (!wrap) return;
    if (wrap.dataset.initialized === 'true') return;
    wrap.dataset.initialized = 'true';

    var track     = wrap.querySelector('.prc-track');
    var viewport  = wrap.querySelector('.prc-track-viewport');
    var dotsWrap  = wrap.querySelector('.prc-dots');

    if (!track || !viewport) return;

    function getCards() {
      return Array.from(track.children);
    }

    function getTotal() {
      return getCards().length;
    }

    var currentIndex = 0;

    /* ---- Determine how many cards are visible at once ---- */
    function visibleCount() {
      var vw = window.innerWidth;
      var cardsDesktop = parseInt(wrap.dataset.cardsDesktop) || 3;
      var cardsMobile = parseInt(wrap.dataset.cardsMobile) || 1;
      if (vw <= 768) return cardsMobile;
      return cardsDesktop;
    }

    /* ---- Build dots ---- */
    function buildDots() {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = '';
      var total = getTotal();
      var visible = visibleCount();
      if (total <= visible) {
        dotsWrap.style.display = 'none';
        return;
      }
      dotsWrap.style.display = '';

      var dotCount = Math.ceil(total / visible);
      for (var d = 0; d < dotCount; d++) {
        (function(idx) {
          var dot = document.createElement('button');
          dot.className = 'prc-dot' + (idx === 0 ? ' prc-dot-active' : '');
          dot.setAttribute('aria-label', 'Go to slide ' + (idx + 1));
          dot.addEventListener('click', function() { goTo(idx * visible); });
          dotsWrap.appendChild(dot);
        })(d);
      }
    }

    /* ---- Update active dot ---- */
    function updateDots() {
      if (!dotsWrap) return;
      var visible = visibleCount();
      var activeDotIdx = Math.round(currentIndex / visible);
      var dots = dotsWrap.querySelectorAll('.prc-dot');
      dots.forEach(function(dot, i) {
        dot.classList.toggle('prc-dot-active', i === activeDotIdx);
      });
    }

    /* ---- Update active card class (middle on desktop 3-up) ---- */
    function updateActiveCard() {
      var cards = getCards();
      var total = cards.length;
      var visible = visibleCount();
      cards.forEach(function(card) { card.classList.remove('prc-active'); });
      if (visible === 3) {
        var mid = currentIndex + 1;
        if (mid < total) cards[mid].classList.add('prc-active');
      } else {
        if (currentIndex < total) cards[currentIndex].classList.add('prc-active');
      }
    }

    /* ---- Compute px offset for track ---- */
    function getCardWidth() {
      var cards = getCards();
      if (cards.length === 0) return 0;
      return cards[0].getBoundingClientRect().width;
    }

    function getGap() {
      var gap = parseFloat(window.getComputedStyle(track).columnGap) || 0;
      return gap;
    }

    /* ---- Keep Both Arrows Always Visible & Active ---- */
    function updateBothArrows() {
      var total = getTotal();
      var visible = visibleCount();

      var prevArrows = wrap.querySelectorAll('.prc-arrow-prev');
      var nextArrows = wrap.querySelectorAll('.prc-arrow-next');

      if (total <= visible) {
        prevArrows.forEach(function(btn) { btn.style.display = 'none'; });
        nextArrows.forEach(function(btn) { btn.style.display = 'none'; });
        if (dotsWrap) dotsWrap.style.display = 'none';
      } else {
        prevArrows.forEach(function(btn) {
          btn.style.display = '';
          btn.style.opacity = '1';
          btn.style.visibility = 'visible';
          btn.style.pointerEvents = 'auto';
        });
        nextArrows.forEach(function(btn) {
          btn.style.display = '';
          btn.style.opacity = '1';
          btn.style.visibility = 'visible';
          btn.style.pointerEvents = 'auto';
        });
        if (dotsWrap) dotsWrap.style.display = '';
      }
    }

    /* ---- Move track with Infinite Wrap-around Loop ---- */
    function goTo(index) {
      var total = getTotal();
      var visible = visibleCount();
      var max = Math.max(0, total - visible);

      if (max === 0) {
        currentIndex = 0;
      } else if (index < 0) {
        currentIndex = max; // Wrap around to last slide
      } else if (index > max) {
        currentIndex = 0;   // Wrap around to first slide
      } else {
        currentIndex = index;
      }

      var cardW = getCardWidth();
      var gap   = getGap();
      var offset = currentIndex * (cardW + gap);
      track.style.transform = 'translateX(-' + offset + 'px)';

      updateDots();
      updateActiveCard();
      updateBothArrows();
    }

    wrap._prcGoTo = goTo;

    /* ---- Arrow clicks (delegated with loop support) ---- */
    wrap.querySelectorAll('.prc-arrow-prev').forEach(function(btn) {
      btn.onclick = function() { goTo(currentIndex - 1); };
    });
    wrap.querySelectorAll('.prc-arrow-next').forEach(function(btn) {
      btn.onclick = function() { goTo(currentIndex + 1); };
    });

    /* ---- Touch / swipe ---- */
    var touchStartX = null;
    var touchStartY = null;

    viewport.addEventListener('touchstart', function(e) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    viewport.addEventListener('touchend', function(e) {
      if (touchStartX === null) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      var dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
        goTo(currentIndex + (dx < 0 ? 1 : -1));
      }
      touchStartX = null;
      touchStartY = null;
    }, { passive: true });

    /* ---- Rebuild on resize ---- */
    var resizeTimer;
    var onResize = function() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function() {
        buildDots();
        goTo(0);
      }, 200);
    };
    window.addEventListener('resize', onResize, { passive: true });

    wrap._cleanup = function() {
      window.removeEventListener('resize', onResize);
      delete wrap.dataset.initialized;
    };

    /* ---- Initial render ---- */
    buildDots();
    goTo(0);
  }

  /* ---- Find all carousels on page ---- */
  function initAll() {
    document.querySelectorAll('[data-prc-id]').forEach(function(wrap) {
      initPRC(wrap);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  /* Shopify live customizer reload & block select support */
  document.addEventListener('shopify:section:load', function() {
    initAll();
  });

  document.addEventListener('shopify:section:unload', function() {
    document.querySelectorAll('[data-prc-id]').forEach(function(wrap) {
      if (wrap._cleanup) wrap._cleanup();
    });
  });

  document.addEventListener('shopify:block:select', function(e) {
    var blockEl = e.target;
    if (!blockEl) return;
    var wrap = blockEl.closest('[data-prc-id]');
    if (!wrap) return;
    var track = wrap.querySelector('.prc-track');
    if (!track) return;
    var cards = Array.from(track.children);
    var index = cards.indexOf(blockEl);
    if (index !== -1 && wrap._prcGoTo) {
      wrap._prcGoTo(index);
    }
  });

})();
