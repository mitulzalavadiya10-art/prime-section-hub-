/* Nature Care About Us JavaScript */
document.addEventListener('DOMContentLoaded', function () {
  const sections = document.querySelectorAll('.nca-section');
  if (!sections.length) return;

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('nca-animated');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });

    sections.forEach((section) => observer.observe(section));
  } else {
    sections.forEach((section) => section.classList.add('nca-animated'));
  }
});
