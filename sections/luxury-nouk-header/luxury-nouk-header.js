/**
 * Prime Section Hub — Luxury Mega Menu Header Suite Component JS
 */
(function () {
  'use strict';

  function initLuxuryHeader(section) {
    if (!section) return;

    // Category Dropdown Toggle
    var catTrigger = section.querySelector('.lnh-category-trigger');
    var catDropdown = section.querySelector('.lnh-category-dropdown');

    if (catTrigger && catDropdown) {
      catTrigger.addEventListener('click', function (e) {
        e.stopPropagation();
        var isOpen = catDropdown.classList.contains('open');
        if (isOpen) {
          catDropdown.classList.remove('open');
          catTrigger.classList.remove('active');
        } else {
          catDropdown.classList.add('open');
          catTrigger.classList.add('active');
        }
      });

      document.addEventListener('click', function (e) {
        if (!catDropdown.contains(e.target) && !catTrigger.contains(e.target)) {
          catDropdown.classList.remove('open');
          catTrigger.classList.remove('active');
        }
      });
    }

    // Mobile Drawer Open / Close
    var mobileTrigger = section.querySelector('.lnh-mobile-trigger');
    var drawer = section.querySelector('.lnh-mobile-drawer');
    var backdrop = section.querySelector('.lnh-drawer-backdrop');
    var closeBtn = section.querySelector('.lnh-drawer-close');

    function openDrawer() {
      if (drawer) drawer.classList.add('open');
      if (backdrop) backdrop.classList.add('open');
      document.body.style.overflow = 'hidden';
    }

    function closeDrawer() {
      if (drawer) drawer.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
      document.body.style.overflow = '';
    }

    if (mobileTrigger) mobileTrigger.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    if (backdrop) backdrop.addEventListener('click', closeDrawer);

    // Sticky Scroll Behavior (Optional Smart Reveal)
    var headerWrapper = section.querySelector('.lnh-header-wrapper');
    if (headerWrapper && headerWrapper.classList.contains('lnh-sticky')) {
      var lastScrollY = window.pageYOffset;
      window.addEventListener('scroll', function () {
        var currentScrollY = window.pageYOffset;
        if (currentScrollY > 120) {
          headerWrapper.classList.add('lnh-scrolled');
        } else {
          headerWrapper.classList.remove('lnh-scrolled');
        }
        lastScrollY = currentScrollY;
      }, { passive: true });
    }
  }

  function initAll() {
    document.querySelectorAll('.lnh-section').forEach(initLuxuryHeader);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (window.Shopify && window.Shopify.designMode) {
    document.addEventListener('shopify:section:load', function (event) {
      initLuxuryHeader(event.target.querySelector('.lnh-section'));
    });

    document.addEventListener('shopify:block:select', function (event) {
      var blockId = event.detail.blockId;
      var item = document.querySelector('[data-block-id="' + blockId + '"]');
      if (item) {
        var mega = item.querySelector('.lnh-mega-menu');
        if (mega) {
          document.querySelectorAll('.lnh-mega-menu.lnh-editor-open').forEach(function(el) { el.classList.remove('lnh-editor-open'); });
          mega.classList.add('lnh-editor-open');
        }
      }
    });

    document.addEventListener('shopify:block:deselect', function (event) {
      var blockId = event.detail.blockId;
      var item = document.querySelector('[data-block-id="' + blockId + '"]');
      if (item) {
        var mega = item.querySelector('.lnh-mega-menu');
        if (mega) mega.classList.remove('lnh-editor-open');
      }
    });

    document.addEventListener('shopify:section:unload', function () {
      document.body.style.overflow = '';
    });
  }
})();
