/* ============================================================================
 * /js/components/depth-carousel.js — items in depth: one in front (D-044)
 * ----------------------------------------------------------------------------
 * Gives every item of a set its distance from the one in front, as the CSS
 * custom property --d and data-depth, so a stylesheet can place it (offset,
 * scale, shade). It moves with the previous / next buttons, the arrow keys,
 * a horizontal swipe, a click on an item behind, or keyboard focus landing on
 * one. CSS owns the look and reduced motion (transitions off).
 *
 *   mode 'line'  : d = index - active, items to both sides (event posters)
 *   mode 'stack' : d = 0 … n-1 around the circle, all behind (a pile of books)
 *
 * A pointer click on an item behind brings it forward instead of following
 * it (a link's default is prevented); a keyboard Enter on the front item acts
 * normally, because focus already brought it forward.
 *
 * Usage:
 *   import { depthCarousel } from '/js/components/depth-carousel.js';
 *   const c = depthCarousel(stageEl, {
 *     items: '[data-depth-item]', prev: btnPrev, next: btnNext,
 *     mode: 'line', onChange: (index, item) => {},
 *   });
 *   c.go(2);
 * ========================================================================== */

export function depthCarousel(root, {
  items = '[data-depth-item]',
  prev = null,
  next = null,
  mode = 'line',
  onChange = null,
} = {}) {
  const list = [...root.querySelectorAll(items)];
  const n = list.length;
  let active = 0;

  function place() {
    list.forEach((item, i) => {
      const d = mode === 'stack' ? (i - active + n) % n : i - active;
      item.style.setProperty('--d', d);
      item.dataset.depth = String(d);
      if (d === 0) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    if (mode === 'line') {
      if (prev) prev.disabled = active === 0;
      if (next) next.disabled = active === n - 1;
    }
    onChange?.(active, list[active]);
  }

  function go(i) {
    const to = mode === 'stack' ? (i + n) % n : Math.max(0, Math.min(n - 1, i));
    if (to === active) return;
    active = to;
    place();
  }

  prev?.addEventListener('click', () => go(active - 1));
  next?.addEventListener('click', () => go(active + 1));

  list.forEach((item, i) => {
    item.addEventListener('click', (e) => {
      // detail is 0 for a keyboard-made click: let it act on the front item.
      if (i !== active && e.detail > 0) {
        e.preventDefault();
        go(i);
      }
    });
    // Keyboard focus only: a mouse press focuses the item before its click,
    // and that click must still see it as behind.
    item.addEventListener('focus', () => { if (item.matches(':focus-visible')) go(i); });
  });

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(active + (e.key === 'ArrowRight' ? 1 : -1));
    // Keep keyboard focus on the item now in front, when focus was on an item.
    if (list.includes(document.activeElement)) list[active].focus({ preventScroll: true });
  });

  // A horizontal swipe on the stage; vertical movement stays a page scroll.
  let startX = null;
  let startY = 0;
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    startX = e.clientX;
    startY = e.clientY;
  });
  root.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(active + (dx < 0 ? 1 : -1));
  });
  root.addEventListener('pointercancel', () => { startX = null; });

  if (n) place();
  return { go, get index() { return active; } };
}
