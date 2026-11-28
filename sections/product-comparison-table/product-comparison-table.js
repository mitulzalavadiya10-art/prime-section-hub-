/* Product Comparison Table Dynamic Column Hover Interactivity & Blur Effect */
(function() {
  function initProductComparisonTables(container) {
    const scope = container || document;
    const tables = scope.querySelectorAll('.pct-table');

    tables.forEach(table => {
      const colCells = table.querySelectorAll('[data-col-index]');

      colCells.forEach(cell => {
        cell.addEventListener('mouseenter', function() {
          const colIndex = this.getAttribute('data-col-index');
          if (!colIndex) return;

          // Enable table-wide hover state for blur defocus calculation
          table.setAttribute('data-has-hover', 'true');

          // Temporarily suppress default static highlight
          table.querySelectorAll('.pct-default-highlight').forEach(el => {
            el.classList.add('pct-default-suppressed');
            el.classList.remove('pct-default-highlight');
          });

          // Clear previous hover column classes
          table.querySelectorAll('.pct-col-hovered').forEach(el => {
            el.classList.remove('pct-col-hovered');
          });

          // Add hover highlight to all matching column cells
          table.querySelectorAll(`[data-col-index="${colIndex}"]`).forEach(el => {
            el.classList.add('pct-col-hovered');
          });
        });
      });

      // Restore default state when mouse leaves the comparison table
      table.addEventListener('mouseleave', function() {
        table.removeAttribute('data-has-hover');

        table.querySelectorAll('.pct-col-hovered').forEach(el => {
          el.classList.remove('pct-col-hovered');
        });

        table.querySelectorAll('.pct-default-suppressed').forEach(el => {
          el.classList.remove('pct-default-suppressed');
          el.classList.add('pct-default-highlight');
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      initProductComparisonTables();
    });
  } else {
    initProductComparisonTables();
  }

  document.addEventListener('shopify:section:load', function(event) {
    initProductComparisonTables(event.target);
  });
})();
