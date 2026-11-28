/**
 * Luxury Dynamic Overlay Header — JavaScript Controller
 * Handles sticky transparent-to-solid scroll transitions,
 * slide-out drawer menu, accordion drilldowns, search modal, and currency selector.
 */

(function () {
  'use strict';

  function initLuxuryHeader(section) {
    if (!section || section.dataset.ldInitialized) return;
    section.dataset.ldInitialized = 'true';

    const isTransparent = section.dataset.transparent === 'true';
    const isSticky = section.dataset.sticky === 'true';

    // ── 1. SCROLL & STICKY CONTROLLER ──
    let ticking = false;

    function handleScroll() {
      const currentScrollY = window.pageYOffset || document.documentElement.scrollTop || window.scrollY || 0;

      if (currentScrollY > 15) {
        if (!section.classList.contains('ld-header--scrolled')) {
          section.classList.add('ld-header--scrolled');
        }
      } else {
        if (section.classList.contains('ld-header--scrolled')) {
          section.classList.remove('ld-header--scrolled');
        }
      }

      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(handleScroll);
        ticking = true;
      }
    }

    // Initial check on load
    handleScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('scroll', onScroll, { passive: true });

    // ── 2. SLIDE-OUT DRAWER MENU ──
    const hamburgerBtn = section.querySelector('.ld-hamburger-btn');
    const drawer = section.querySelector('.ld-drawer');
    const drawerClose = section.querySelector('.ld-drawer__close');
    const drawerBackdrop = section.querySelector('.ld-drawer__backdrop');

    function openDrawer() {
      if (!drawer) return;
      drawer.classList.add('ld-drawer--open');
      drawer.setAttribute('aria-hidden', 'false');
      if (hamburgerBtn) hamburgerBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    }

    function closeDrawer() {
      if (!drawer) return;
      drawer.classList.remove('ld-drawer--open');
      drawer.setAttribute('aria-hidden', 'true');
      if (hamburgerBtn) hamburgerBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }

    if (hamburgerBtn) {
      hamburgerBtn.addEventListener('click', function (e) {
        e.preventDefault();
        openDrawer();
      });
    }

    if (drawerClose) {
      drawerClose.addEventListener('click', function (e) {
        e.preventDefault();
        closeDrawer();
      });
    }

    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', closeDrawer);
    }

    // Accordion submenu toggling
    const submenuBtns = section.querySelectorAll('.ld-drawer-nav__btn, .ld-drawer-sub__btn');
    submenuBtns.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', !expanded);
      });
    });

    // ── 3. LIVE SEARCH MODAL ──
    const searchBtn = section.querySelector('.ld-search-btn');
    const searchModal = section.querySelector('.ld-search-modal');
    const searchClose = section.querySelector('.ld-search-modal__close');
    const searchBackdrop = section.querySelector('.ld-search-modal__backdrop');
    const searchInput = section.querySelector('.ld-search-input');

    function openSearch() {
      if (!searchModal) return;
      searchModal.classList.add('ld-search-modal--open');
      searchModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      setTimeout(function () {
        if (searchInput) searchInput.focus();
      }, 100);
    }

    function closeSearch() {
      if (!searchModal) return;
      searchModal.classList.remove('ld-search-modal--open');
      searchModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    if (searchBtn) {
      searchBtn.addEventListener('click', function (e) {
        e.preventDefault();
        openSearch();
      });
    }

    if (searchClose) {
      searchClose.addEventListener('click', function (e) {
        e.preventDefault();
        closeSearch();
      });
    }

    if (searchBackdrop) {
      searchBackdrop.addEventListener('click', closeSearch);
    }

    // ── 4. LOCALIZATION / CURRENCY SELECTOR ──
    const locWrapper = section.querySelector('.ld-localization-wrapper');
    const locBtn = section.querySelector('.ld-localization-btn');

    if (locBtn && locWrapper) {
      locBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isOpen = locWrapper.classList.contains('ld-open');
        locWrapper.classList.toggle('ld-open', !isOpen);
        locBtn.setAttribute('aria-expanded', !isOpen);
      });

      document.addEventListener('click', function (e) {
        if (!locWrapper.contains(e.target)) {
          locWrapper.classList.remove('ld-open');
          locBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // ── 5. GLOBAL KEYBOARD ACCESSIBILITY (ESC to close) ──
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (drawer && drawer.classList.contains('ld-drawer--open')) {
          closeDrawer();
        }
        if (searchModal && searchModal.classList.contains('ld-search-modal--open')) {
          closeSearch();
        }
        if (locWrapper && locWrapper.classList.contains('ld-open')) {
          locWrapper.classList.remove('ld-open');
          if (locBtn) locBtn.setAttribute('aria-expanded', 'false');
        }
      }
    });
  }

  // Initialize on DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      document.querySelectorAll('.ld-header').forEach(initLuxuryHeader);
    });
  } else {
    document.querySelectorAll('.ld-header').forEach(initLuxuryHeader);
  }

  // Shopify Theme Editor Integration
  document.addEventListener('shopify:section:load', function (e) {
    const section = e.target.querySelector('.ld-header') || (e.target.classList.contains('ld-header') ? e.target : null);
    if (section) initLuxuryHeader(section);
  });

  document.addEventListener('shopify:section:unload', function () {
    document.body.style.overflow = '';
  });
})();
