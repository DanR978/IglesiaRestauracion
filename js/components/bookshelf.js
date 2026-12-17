/* ============================================================================
 * /js/components/bookshelf.js — the study workbooks on their shelves (D-044)
 * ----------------------------------------------------------------------------
 * Each pile ([data-books], written by scripts/discipulado/build-pdfs.mjs) is a
 * depth carousel in stack mode (js/components/depth-carousel.js): the book in
 * front shows its cover, the others fan out behind it, a step to the right.
 * A tap on a book behind brings it forward; a tap on the front one downloads
 * it; a swipe, the arrows on the pile's edges (mouse and keyboard screens) and
 * the arrow keys go through the pile. «Descargar» and «Vista previa» (beside
 * the pile, or under the shelf) follow the book in front, and a screen reader
 * hears its name. The first time a pile is
 * fully in view it turns to the next book and back, once, to show it turns.
 * Without JavaScript the pile stays as written and every book is a plain
 * download link.
 * On a phone the levels take turns too: one shelf at a time, a swipe on the
 * shelf or a level number under it moving between them (the list is marked
 * .is-carousel; a swipe on a pile still goes through its books). On a wider
 * screen every shelf stands in the case and the numbers are hidden.
 * Styles: css/components/bookshelf.css.
 *
 * Usage (index.html): <script type="module" src="/js/components/bookshelf.js"></script>
 * ========================================================================== */
import { depthCarousel } from '/js/components/depth-carousel.js';
import { el } from '/js/utils/dom.js';

// Mirrors the phone breakpoint in bookshelf.css.
const PHONE = window.matchMedia('(max-width: 600px)');
const STILL = window.matchMedia('(prefers-reduced-motion: reduce)');

for (const pile of document.querySelectorAll('[data-books]')) {
  const shelf = pile.closest('.shelf');
  const now = shelf?.querySelector('.books__now');
  const download = shelf?.querySelector('[data-download]');
  const preview = shelf?.querySelector('[data-preview]');
  let showing = false;   // the one-time turn below: not announced
  const pileCarousel = depthCarousel(pile, {
    items: '.book',
    prev: shelf?.querySelector('[data-prev]'),
    next: shelf?.querySelector('[data-next]'),
    mode: 'stack',
    onChange: (index, book) => {
      const href = book.getAttribute('href');
      if (download) {
        download.href = href;
        download.setAttribute('download', book.getAttribute('download'));
      }
      if (preview) preview.href = href;
      if (now && !showing) now.textContent = `${book.dataset.week}: ${book.dataset.title} (${book.dataset.meta})`;
    },
  });
  shelf?.classList.add('is-live');
  showTurn(pile, pileCarousel, (on) => { showing = on; });
}

/** Turn the pile to its next book and back, once, the first time it is fully in view. */
function showTurn(pile, pileCarousel, setShowing) {
  if (STILL.matches || !('IntersectionObserver' in window) || pile.querySelectorAll('.book').length < 2) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    setTimeout(() => {
      if (pileCarousel.index !== 0) return;   // already turned by hand
      setShowing(true);
      pileCarousel.go(1);
      setTimeout(() => {
        if (pileCarousel.index === 1) pileCarousel.go(0);
        setShowing(false);
      }, 1100);
    }, 400);
  }, { threshold: 1 });
  io.observe(pile);
}

/** One level at a time on a phone: --ld (-1, 0, 1) says which side each shelf waits on. */
function levelCarousel(list) {
  const shelves = [...list.querySelectorAll(':scope > .shelf')];
  if (shelves.length < 2) return;
  let active = 0;

  const levels = shelves.map((shelf, i) => el('button', {
    type: 'button',
    class: 'shelves__level',
    'aria-label': shelf.querySelector('.shelf__label')?.textContent.trim() || `Nivel ${i + 1}`,
    onclick: () => go(i),
  }, String(i + 1)));
  const nav = el('div', { class: 'shelves__nav', role: 'group', 'aria-label': 'Niveles' }, [
    el('span', { class: 'shelves__nav-label', 'aria-hidden': 'true' }, 'Nivel'),
    ...levels,
  ]);
  list.after(nav);

  function place() {
    shelves.forEach((shelf, i) => {
      shelf.style.setProperty('--ld', Math.sign(i - active));
      shelf.classList.toggle('is-current', i === active);
    });
    levels.forEach((button, i) => {
      if (i === active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function go(i) {
    const to = Math.max(0, Math.min(shelves.length - 1, i));
    if (to === active) return;
    active = to;
    place();
  }

  nav.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(active + (e.key === 'ArrowRight' ? 1 : -1));
    levels[active].focus();
  });

  // A horizontal swipe on the shelf, outside the pile (the pile swipes its own
  // books); vertical movement stays a page scroll.
  let startX = null;
  let startY = 0;
  list.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !PHONE.matches || e.target.closest('[data-books]')) return;
    startX = e.clientX;
    startY = e.clientY;
  });
  list.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(active + (dx < 0 ? 1 : -1));
  });
  list.addEventListener('pointercancel', () => { startX = null; });

  place();
  list.classList.add('is-carousel');
}

document.querySelectorAll('.shelves').forEach(levelCarousel);
