/*
  Prime Section Hub — Bulletproof Footer
  Vanilla JS tab switching, mobile accordion logic, and video loop handler.
*/
(function () {
  'use strict';

  function initBulletproofFooter(wrap) {
    if (!wrap || wrap.dataset.bpInit === 'true') return;
    wrap.dataset.bpInit = 'true';

    // ── DESKTOP TAB SWITCHING ──
    var tabBtns  = wrap.querySelectorAll('.bp-tab-button');
    var menuGroups = wrap.querySelectorAll('.bp-links-group');

    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.dataset.target;

        tabBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');

        menuGroups.forEach(function (group) {
          if (group.id === targetId) {
            group.classList.add('active');
          } else {
            group.classList.remove('active');
          }
        });
      });
    });

    // ── MOBILE ACCORDION TOGGLE ──
    var accBtns = wrap.querySelectorAll('.bp-acc-btn');

    accBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var accItem = btn.closest('.bp-acc-item');
        if (!accItem) return;

        var allItems = wrap.querySelectorAll('.bp-acc-item');
        allItems.forEach(function (item) {
          if (item !== accItem) {
            item.classList.remove('is-open');
          }
        });

        accItem.classList.toggle('is-open');
      });
    });

    // ── VIDEO PLAYBACK & LOOP LIFECYCLE ──
    var videos = wrap.querySelectorAll('.footer-logo-video');
    videos.forEach(function (video) {
      video.play().catch(function () {});
      video.addEventListener('ended', function () {
        video.currentTime = 0;
        video.play();
      }, false);
    });
  }

  function initAll() {
    document.querySelectorAll('.bp-footer-section').forEach(initBulletproofFooter);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load',   initAll);
  document.addEventListener('shopify:section:select', initAll);
  document.addEventListener('shopify:block:select', function (e) {
    var blockEl = e.target ? e.target.closest('.bp-acc-item') : null;
    var wrap = e.target ? e.target.closest('.bp-footer-section') : null;
    if (wrap && blockEl) {
      blockEl.classList.add('is-open');
    }
  });

})();
