/* ============================================================================
 * /js/components/bookshelf.js — the study workbooks on their shelves (D-044)
 * ----------------------------------------------------------------------------
 * Each pile ([data-books], written by scripts/discipulado/build-pdfs.mjs) is a
 * depth carousel in stack mode (js/components/depth-carousel.js): the book in
 * front shows its cover, the others stand behind it, a step to the right.
 * A tap on a book behind brings it forward; a tap on the front one downloads
 * it; the arrows and the arrow keys go through the pile. The caption beside
 * the pile names the book in front. Without JavaScript the pile stays as
 * written and every book is a plain download link.
 * Styles: css/components/bookshelf.css.
 *
 * Usage (index.html): <script type="module" src="/js/components/bookshelf.js"></script>
 * ========================================================================== */
import { depthCarousel } from '/js/components/depth-carousel.js';

for (const pile of document.querySelectorAll('[data-books]')) {
  const shelf = pile.closest('.shelf');
  const now = shelf?.querySelector('.books__now');
  depthCarousel(pile, {
    items: '.book',
    prev: shelf?.querySelector('[data-prev]'),
    next: shelf?.querySelector('[data-next]'),
    mode: 'stack',
    onChange: (index, book) => {
      if (!now) return;
      now.querySelector('.books__week').textContent = book.dataset.week;
      now.querySelector('.books__title').textContent = book.dataset.title;
      now.querySelector('.books__meta').textContent = book.dataset.meta;
    },
  });
  shelf?.classList.add('is-live');
}
