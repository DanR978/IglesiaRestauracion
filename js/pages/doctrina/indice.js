/* ============================================================================
 * /js/pages/doctrina/indice.js — the index beside «Lo que creemos» (D-042)
 * ----------------------------------------------------------------------------
 * Enhances the index of the seven truths ([data-doc-index]):
 *   - marks the truth being read (aria-current) as the page scrolls;
 *   - phones (≤768px): the index is a closed <details> and folds again after
 *     a jump; wider screens keep it open (its <summary> is hidden in CSS);
 *   - keeps the page's query string on the links, so a jump stays on this
 *     page instead of reloading it (<base href="/"> rules out bare #links).
 * Without JS the index is an open list of plain anchor links.
 *
 * Usage: <script type="module" src="/js/pages/doctrina/indice.js"></script>
 * ========================================================================== */

const PHONE_QUERY = '(max-width: 768px)';
// The reading line: a truth is "current" while it crosses 35% down the screen.
const READING_LINE = '-35% 0px -64% 0px';

function initIndex(nav) {
  const fold = nav.querySelector('details');
  const links = [...nav.querySelectorAll('a[href*="#"]')]
    .filter((a) => document.getElementById(a.hash.slice(1)));
  if (!links.length) return;

  for (const a of links) a.href = `${location.pathname}${location.search}${a.hash}`;

  const phone = window.matchMedia(PHONE_QUERY);
  const syncFold = () => { if (fold) fold.open = !phone.matches; };
  phone.addEventListener('change', syncFold);
  syncFold();

  nav.addEventListener('click', (event) => {
    if (fold && phone.matches && event.target.closest('a')) fold.open = false;
  });

  const mark = (id) => {
    for (const a of links) {
      if (a.hash.slice(1) === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  };

  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) mark(entry.target.id);
  }, { rootMargin: READING_LINE });
  for (const a of links) io.observe(document.getElementById(a.hash.slice(1)));
}

const nav = document.querySelector('[data-doc-index]');
if (nav) initIndex(nav);
