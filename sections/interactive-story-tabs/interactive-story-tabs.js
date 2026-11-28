/**
 * Interactive Story Tabs Component
 */
(function() {
  function initInteractiveTabs(section) {
    if (!section) return;

    var tabButtons = section.querySelectorAll('.ist-tab-btn');
    var lifestyleLayers = section.querySelectorAll('.ist-lifestyle-layer');
    var productPanels = section.querySelectorAll('.ist-products-panel');
    var ctaLink = section.querySelector('.ist-cta-link');
    var triggerMode = section.getAttribute('data-trigger') || 'click';

    function switchTab(targetIndex) {
      tabButtons.forEach(function(btn, idx) {
        if (idx === targetIndex) {
          btn.classList.add('active');
          var newUrl = btn.getAttribute('data-tab-url');
          if (ctaLink && newUrl) {
            ctaLink.setAttribute('href', newUrl);
          }
        } else {
          btn.classList.remove('active');
        }
      });

      lifestyleLayers.forEach(function(layer, idx) {
        if (idx === targetIndex) {
          layer.classList.add('active');
        } else {
          layer.classList.remove('active');
        }
      });

      productPanels.forEach(function(panel, idx) {
        if (idx === targetIndex) {
          panel.classList.add('active');
        } else {
          panel.classList.remove('active');
        }
      });
    }

    tabButtons.forEach(function(btn, index) {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        switchTab(index);
      });

      if (triggerMode === 'hover') {
        btn.addEventListener('mouseenter', function() {
          switchTab(index);
        });
      }
    });
  }

  document.querySelectorAll('.ist-section').forEach(initInteractiveTabs);
})();
