/* Spa Beauty Service Showcase JavaScript */
function initSbssSection() {
  const sections = document.querySelectorAll('[data-section-id]');
  if (!sections.length) return;

  sections.forEach((section) => {
    const badge = section.querySelector('.sbss-badge-circle');
    if (!badge) return;

    if (badge.getAttribute('data-sbss-initialized') === 'true') return;
    badge.setAttribute('data-sbss-initialized', 'true');
  });
}

// Immediate execution & DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSbssSection);
} else {
  initSbssSection();
}

// Support Shopify Theme Editor dynamic re-rendering
if (typeof window !== 'undefined') {
  document.addEventListener('shopify:section:load', function (e) {
    const badge = e.target.querySelector('.sbss-badge-circle');
    if (badge) {
      badge.removeAttribute('data-sbss-initialized');
      initSbssSection();
    }
  });
  document.addEventListener('shopify:section:select', initSbssSection);
}
