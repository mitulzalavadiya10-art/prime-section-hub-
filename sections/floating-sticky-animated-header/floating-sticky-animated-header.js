(function() {
  function getAnnouncementBarHeight(headerWrapper) {
    var totalHeight = 0;

    // 1. Check inside Shopify Header Group or preceding sibling sections
    var headerGroup = headerWrapper.closest('.shopify-section-group-header-group, header-group, #shopify-section-header-group, [id*="header-group"]');
    var parent = headerGroup || headerWrapper.parentElement;

    if (parent) {
      var currentSection = headerWrapper.closest('.shopify-section') || headerWrapper;
      var siblings = Array.prototype.slice.call(parent.children);

      for (var i = 0; i < siblings.length; i++) {
        var sib = siblings[i];
        if (sib === currentSection || sib.contains(headerWrapper)) {
          break; // Stop at our own section
        }

        var style = window.getComputedStyle(sib);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
          continue;
        }

        var rect = sib.getBoundingClientRect();
        if (rect.height > 0) {
          totalHeight += rect.height;
        }
      }
    }

    // 2. Fallback: Search for global announcement bar selectors if not found in header group siblings
    if (totalHeight === 0) {
      var announcementSelectors = [
        '.announcement-bar',
        '.announcement-bar-section',
        '[class*="announcement-bar"]',
        '[id*="announcement-bar"]',
        '.utility-bar',
        '#shopify-section-announcement-bar',
        '[data-header-announcement]'
      ];

      for (var j = 0; j < announcementSelectors.length; j++) {
        var el = document.querySelector(announcementSelectors[j]);
        if (el) {
          var elStyle = window.getComputedStyle(el);
          if (elStyle.display !== 'none' && elStyle.visibility !== 'hidden' && el.offsetHeight > 0) {
            var elRect = el.getBoundingClientRect();
            if (elRect.top < 150) {
              totalHeight = elRect.height;
              break;
            }
          }
        }
      }
    }

    return Math.round(totalHeight);
  }

  function initFloatingStickyHeader() {
    var headers = document.querySelectorAll('.fsah-header');

    headers.forEach(function(header) {
      var wrapper = header.closest('.fsah-section-wrapper') || header.parentElement;
      var isStickyEnabled = header.getAttribute('data-sticky-enabled') !== 'false';
      var isForceFullWidth = header.classList.contains('is-full-width');
      var isAutoOffset = header.getAttribute('data-auto-offset') !== 'false';
      var threshold = parseInt(header.getAttribute('data-scroll-threshold') || '15', 10);
      var sectionId = header.id.replace('fsah-header-', '');

      var lastOffsetStr = '';
      var isUpdating = false;

      function updateAnnouncementOffset() {
        if (!isAutoOffset || isUpdating) {
          return 0;
        }
        isUpdating = true;
        var h = getAnnouncementBarHeight(wrapper);
        var newStr = h + 'px';
        if (lastOffsetStr !== newStr) {
          lastOffsetStr = newStr;
          var sectionElem = header.closest('.shopify-section') || wrapper.parentElement || wrapper;
          if (sectionElem && sectionElem.style) {
            sectionElem.style.setProperty('--fsah-announcement-offset', newStr);
          }
          wrapper.style.setProperty('--fsah-announcement-offset', newStr);
          header.style.setProperty('--fsah-announcement-offset', newStr);
          if (document.documentElement && document.documentElement.style) {
            document.documentElement.style.setProperty('--fsah-announcement-offset', newStr);
          }
        }
        isUpdating = false;
        return h;
      }

      var announcementHeight = updateAnnouncementOffset();

      if (header.dataset.initialized) {
        updateAnnouncementOffset();
        return;
      }
      header.dataset.initialized = 'true';

      // Mobile Drawer Toggle
      var toggleBtn = document.getElementById('fsah-mobile-toggle-' + sectionId);
      var drawer = document.getElementById('fsah-mobile-drawer-' + sectionId);
      var mobileSearchBtn = document.getElementById('fsah-mobile-search-btn-' + sectionId);

      if (toggleBtn && drawer) {
        toggleBtn.addEventListener('click', function() {
          drawer.classList.toggle('is-open');
        });
      }

      if (mobileSearchBtn && drawer) {
        mobileSearchBtn.addEventListener('click', function() {
          drawer.classList.toggle('is-open');
          var input = drawer.querySelector('.fsah-search-input');
          if (input && drawer.classList.contains('is-open')) {
            setTimeout(function() { input.focus(); }, 150);
          }
        });
      }

      // Fetch live storefront cart count
      var cartCountElem = document.getElementById('fsah-cart-count-' + sectionId);
      if (cartCountElem && window.fetch) {
        fetch(window.Shopify ? window.Shopify.routes.root + 'cart.js' : '/cart.js')
          .then(function(res) { return res.json(); })
          .then(function(cart) {
            if (cart && typeof cart.item_count === 'number') {
              cartCountElem.textContent = cart.item_count;
              if (cart.item_count === 0) {
                cartCountElem.style.display = 'none';
              } else {
                cartCountElem.style.display = 'flex';
              }
            }
          })
          .catch(function() {});
      }

      // Ultra-Smooth Scroll Sticky Morphing Animation & Offset Check
      var ticking = false;

      function updateStickyState() {
        var currentScroll = window.scrollY || window.pageYOffset || 0;
        var effectiveThreshold = announcementHeight > 0 ? announcementHeight : threshold;

        if (currentScroll > effectiveThreshold) {
          header.classList.add('is-scrolled');
        } else {
          header.classList.remove('is-scrolled');
        }
        ticking = false;
      }

      function onScroll() {
        if (!ticking) {
          window.requestAnimationFrame(updateStickyState);
          ticking = true;
        }
      }

      function onResize() {
        announcementHeight = updateAnnouncementOffset();
        updateStickyState();
      }

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });

      updateStickyState();

      // MutationObserver to catch Shopify Theme Editor toggle of Announcement Bar
      var observer = null;
      if (window.MutationObserver) {
        observer = new MutationObserver(function(mutations) {
          if (isUpdating) return;
          var isSelfMutation = mutations.every(function(m) {
            return wrapper.contains(m.target);
          });
          if (isSelfMutation) return;

          announcementHeight = updateAnnouncementOffset();
          updateStickyState();
        });
        var targetNode = wrapper.closest('.shopify-section-group-header-group, header-group, #shopify-section-header-group');
        if (targetNode) {
          observer.observe(targetNode, { childList: true, subtree: true, attributeFilter: ['class', 'hidden'] });
        }
      }

      header._cleanup = function() {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
        if (observer) observer.disconnect();
        if (document.documentElement && document.documentElement.style) {
          document.documentElement.style.removeProperty('--fsah-announcement-offset');
        }
        delete header.dataset.initialized;
      };
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFloatingStickyHeader);
  } else {
    initFloatingStickyHeader();
  }

  document.addEventListener('shopify:section:load', initFloatingStickyHeader);
  document.addEventListener('shopify:section:select', initFloatingStickyHeader);
  document.addEventListener('shopify:section:unload', function(e) {
    var headers = document.querySelectorAll('.fsah-header');
    headers.forEach(function(h) {
      if (h._cleanup) h._cleanup();
    });
  });
  document.addEventListener('shopify:section:reorder', initFloatingStickyHeader);
})();
