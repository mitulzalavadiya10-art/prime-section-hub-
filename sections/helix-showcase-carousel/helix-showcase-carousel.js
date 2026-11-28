/**
 * Helix Showcase Carousel JS
 * Infinite-loop smooth horizontal track-slide carousel.
 * Always maintains product cards on left, center, and right.
 * 2 Clones at start & 2 clones at end ensure seamless infinite looping in both directions.
 * Active center slide scales up. Side slides scale down.
 * Magnetic floating cursor arrow follows mouse hover.
 */
document.addEventListener('DOMContentLoaded', initAll);
document.addEventListener('shopify:section:load', (e) => {
  const sec = e.target.querySelector('[data-hsc2-viewport]')?.closest('.hsc2-section');
  if (sec) init(sec);
});

function initAll() {
  document.querySelectorAll('.hsc2-section').forEach(init);
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

function init(section) {
  if (!section || section.dataset.hsc2Init === '1') return;
  section.dataset.hsc2Init = '1';

  const card       = section.querySelector('[data-hsc2-card]');
  const viewport   = section.querySelector('[data-hsc2-viewport]');
  const track      = section.querySelector('[data-hsc2-track]');
  let realSlides   = Array.from(section.querySelectorAll('[data-hsc2-slide]'));
  const dotsWrap   = section.querySelector('[data-hsc2-dots]');
  const cursorEl   = section.querySelector('[data-hsc2-cursor-arrow]');

  if (!viewport || !track || realSlides.length === 0) return;

  // Duplicate slides if fewer than 3 so 3-card layout always has distinct items
  if (realSlides.length < 3) {
    const origCount = realSlides.length;
    for (let k = 0; k < (4 - origCount); k++) {
      const dup = realSlides[k % origCount].cloneNode(true);
      dup.dataset.hsc2Index = realSlides.length;
      track.appendChild(dup);
      realSlides.push(dup);
    }
  }

  const total = realSlides.length; // total >= 3

  /* ── Create 2 clones on Left & 2 clones on Right ── */
  const cloneLast1 = realSlides[total - 2].cloneNode(true);
  const cloneLast2 = realSlides[total - 1].cloneNode(true);
  const cloneFirst1 = realSlides[0].cloneNode(true);
  const cloneFirst2 = realSlides[1].cloneNode(true);

  [cloneLast1, cloneLast2, cloneFirst1, cloneFirst2].forEach((c) => {
    c.removeAttribute('data-hsc2-slide');
    c.removeAttribute('data-hsc2-index');
    c.dataset.hsc2Clone = 'true';
  });

  // Prepend last two items so left side is never empty
  track.insertBefore(cloneLast2, track.firstChild); // Slot 1
  track.insertBefore(cloneLast1, track.firstChild); // Slot 0

  // Append first two items so right side is never empty
  track.appendChild(cloneFirst1); // Slot total + 2
  track.appendChild(cloneFirst2); // Slot total + 3

  const allSlides = Array.from(track.children);
  const CLONE_OFFSET = 2; // Real Index 0 is at Slot 2
  let currentSlot = CLONE_OFFSET; // Start at Slot 2 (Real P0)
  let locked = false;
  const LOCK_MS = 560;

  function getSlideWidthPct() {
    return window.innerWidth <= 768 ? 100 : (100 / 3);
  }

  /* ── Build Dots ──────────────────────────────────── */
  if (dotsWrap) {
    dotsWrap.innerHTML = '';
    realSlides.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.className = 'hsc2-dot' + (i === 0 ? ' hsc2-dot-active' : '');
      dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        goToRealIndex(i);
      });
      dotsWrap.appendChild(dot);
    });
  }

  /* ── Position Track ──────────────────────────────── */
  function setTrackPosition(slotIndex, animate = true) {
    const slidePct = getSlideWidthPct();
    const offset = window.innerWidth <= 768
      ? -(slotIndex * 100)
      : -((slotIndex - 1) * slidePct);

    track.style.transition = animate ? 'transform 0.55s cubic-bezier(0.25, 1, 0.35, 1)' : 'none';
    track.style.transform  = `translateX(${offset}%)`;
  }

  /* ── Update Active Classes ───────────────────────── */
  function updateClasses(slotIndex) {
    allSlides.forEach((sl, s) => {
      sl.classList.toggle('hsc2-slide-active', s === slotIndex);
    });

    const realIdx = mod(slotIndex - CLONE_OFFSET, total);
    if (dotsWrap) {
      dotsWrap.querySelectorAll('.hsc2-dot').forEach((d, i) => {
        d.classList.toggle('hsc2-dot-active', i === realIdx);
      });
    }
  }

  /* ── Instant Teleport Helper ─────────────────────── */
  function teleportTo(targetSlot) {
    section.classList.add('hsc2-no-transition');
    currentSlot = targetSlot;
    setTrackPosition(currentSlot, false);
    updateClasses(currentSlot);

    void track.offsetHeight;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        section.classList.remove('hsc2-no-transition');
      });
    });
  }

  /* ── Navigation Helpers ──────────────────────────── */
  function goToSlot(slotIndex, animate = true) {
    if (locked && animate) return;
    if (animate) {
      locked = true;
      setTimeout(() => { locked = false; }, LOCK_MS);
    }
    currentSlot = slotIndex;
    setTrackPosition(currentSlot, animate);
    updateClasses(currentSlot);
  }

  function goToRealIndex(realIdx, animate = true) {
    goToSlot(realIdx + CLONE_OFFSET, animate);
  }

  function step(dir) {
    goToSlot(currentSlot + dir, true);
  }

  /* ── Seamless Infinite Teleport Jump ─────────────── */
  track.addEventListener('transitionend', (e) => {
    if (e.target !== track || (e.propertyName && e.propertyName !== 'transform')) return;

    // Teleport left clones back to real equivalent
    if (currentSlot === 1) {
      teleportTo(total + 1); // Real P(N-1)
    } else if (currentSlot === 0) {
      teleportTo(total); // Real P(N-2)
    }
    // Teleport right clones back to real equivalent
    else if (currentSlot === total + 2) {
      teleportTo(CLONE_OFFSET); // Real P0 (Slot 2)
    } else if (currentSlot === total + 3) {
      teleportTo(CLONE_OFFSET + 1); // Real P1 (Slot 3)
    }
  });

  /* ── Initial Position ────────────────────────────── */
  teleportTo(CLONE_OFFSET);

  /* ── Mobile Nav Buttons ──────────────────────────── */
  const btnPrev = section.querySelector('[data-hsc2-prev]');
  const btnNext = section.querySelector('[data-hsc2-next]');

  if (btnPrev) {
    btnPrev.addEventListener('click', (e) => {
      e.stopPropagation();
      step(-1);
    });
  }

  if (btnNext) {
    btnNext.addEventListener('click', (e) => {
      e.stopPropagation();
      step(1);
    });
  }

  /* ── Slide Clicks ────────────────────────────────── */
  allSlides.forEach((sl, slotIdx) => {
    sl.addEventListener('click', (e) => {
      if (e.target.closest('a, .hsc2-btn, .hsc2-nav-btn')) return;
      if (slotIdx !== currentSlot) {
        e.stopPropagation();
        goToSlot(slotIdx, true);
      }
    });
  });

  /* ── Card Left/Right Half Clicks (Desktop Only) ───── */
  if (card) {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a, .hsc2-btn, .hsc2-nav-btn, .hsc2-dot')) return;
      // Skip card half-clicks on touch screens to prevent accidental slide flips while scrolling
      const isTouch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
      if (isTouch) return;

      const rect = card.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      if (clickX < rect.width / 2) {
        step(-1);
      } else {
        step(1);
      }
    });
  }

  /* ── Magnetic Cursor Arrow ────────────────────────── */
  if (cursorEl && card) {
    card.addEventListener('mousemove', (e) => {
      const isTouch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
      if (isTouch) return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      cursorEl.style.setProperty('--arrow-x', `${x}px`);
      cursorEl.style.setProperty('--arrow-y', `${y}px`);
      cursorEl.setAttribute('data-dir', x < rect.width / 2 ? 'prev' : 'next');
    });
  }

  /* ── Touch Swipe ──────────────────────────────────── */
  let tx = 0;
  let ty = 0;
  viewport.addEventListener('touchstart', (e) => {
    tx = e.changedTouches[0].clientX;
    ty = e.changedTouches[0].clientY;
  }, { passive: true });

  viewport.addEventListener('touchend', (e) => {
    const diffX = e.changedTouches[0].clientX - tx;
    const diffY = e.changedTouches[0].clientY - ty;
    // Trigger horizontal slide transition only if horizontal drag exceeds vertical drag
    if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
      step(diffX < 0 ? 1 : -1);
    }
  }, { passive: true });

  /* ── Keyboard Navigation ─────────────────────────── */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });



  /* ── Shopify Theme Editor Block Selection ────────── */
  document.addEventListener('shopify:block:select', (e) => {
    if (!section.contains(e.target)) return;
    const sl = e.target.closest('[data-hsc2-slide]');
    if (sl) {
      const idx = parseInt(sl.dataset.hsc2Index, 10);
      if (!isNaN(idx)) goToRealIndex(idx, true);
    }
  });

  /* ── Window Resize ───────────────────────────────── */
  const onResize = () => {
    setTrackPosition(currentSlot, false);
  };
  window.addEventListener('resize', onResize, { passive: true });

  section._cleanup = () => {
    window.removeEventListener('resize', onResize);
    delete section.dataset.hsc2Init;
  };
}

document.addEventListener('shopify:section:unload', (e) => {
  document.querySelectorAll('.hsc2-section').forEach((sec) => {
    if (sec._cleanup) sec._cleanup();
  });
});
