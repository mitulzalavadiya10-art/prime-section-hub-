// Brand Goal & Mission Statement Javascript
(function() {
  function initBrandMissionStatement() {
    // Section initialization hook
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBrandMissionStatement);
  } else {
    initBrandMissionStatement();
  }

  document.addEventListener('shopify:section:load', initBrandMissionStatement);
})();
