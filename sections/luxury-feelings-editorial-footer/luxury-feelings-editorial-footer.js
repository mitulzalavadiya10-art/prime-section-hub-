/* Luxury Feelings Editorial Footer - General Script */

(function() {
  function initFeelingsFooter(section) {
    if (!section) return;
    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    // Handle Mobile Accordion Menu Toggle
    const accordionHeaders = section.querySelectorAll(".lff-accordion-header");
    accordionHeaders.forEach(header => {
      header.addEventListener("click", function() {
        if (window.innerWidth >= 750) return;
        const parentCol = this.closest(".lff-menu-col");
        if (!parentCol) return;

        const isOpen = parentCol.classList.contains("is-open");

        // Close other open accordion columns in this section
        section.querySelectorAll(".lff-menu-col.is-open").forEach(col => {
          if (col !== parentCol) {
            col.classList.remove("is-open");
            const h = col.querySelector(".lff-accordion-header");
            if (h) {
              h.setAttribute("aria-expanded", "false");
              const c = h.querySelector(".lff-accordion-chevron");
              if (c) c.textContent = "+";
            }
          }
        });

        // Toggle current column
        parentCol.classList.toggle("is-open", !isOpen);
        this.setAttribute("aria-expanded", !isOpen ? "true" : "false");
        const chevron = this.querySelector(".lff-accordion-chevron");
        if (chevron) {
          chevron.textContent = !isOpen ? "−" : "+";
        }
      });
    });
  }

  function initAll() {
    document.querySelectorAll(".lff-footer").forEach(initFeelingsFooter);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  document.addEventListener("shopify:section:load", function(e) {
    if (e.target && e.target.classList.contains("lff-footer")) {
      initFeelingsFooter(e.target);
    } else {
      initAll();
    }
  });
})();
