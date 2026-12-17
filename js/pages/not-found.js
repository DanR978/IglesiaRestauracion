/* ============================================================================
 * /js/pages/not-found.js — the 404 says what was not found (D-042)
 * ----------------------------------------------------------------------------
 * Names the address that failed and, when its first segment is close to one
 * of the site's pages (a typo, an old link, a sub-page that no longer exists),
 * offers that page: "¿Buscabas Visítanos?". Nothing is fetched; without JS
 * the note stays hidden and the page still lists the ways on.
 *
 * Usage: <script type="module" src="/js/pages/not-found.js"></script>
 *   markup: <p class="nf-hero__note" data-nf-note hidden></p>
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';

const PAGES = [
  ['/quienes-somos/', 'Quiénes somos'],
  ['/lideres/', 'Nuestros líderes'],
  ['/vision-valores/', 'Visión y valores'],
  ['/doctrina/', 'Doctrina'],
  ['/visitanos/', 'Visítanos'],
  ['/proximos-pasos/', 'Próximos pasos'],
  ['/discipulado/', 'Discipulado'],
  ['/oracion/', 'Pide oración'],
  ['/contacto/', 'Contáctanos'],
  ['/eventos/', 'Próximos eventos'],
  ['/calendario/', 'Calendario'],
  ['/sermones/', 'Sermones'],
  ['/galeria/', 'Galería'],
  ['/donacion/', 'Dar'],
  ['/navidad/', 'Navidad'],
  ['/semana-santa/', 'Semana Santa'],
  ['/accion-de-gracias/', 'Acción de Gracias'],
  ['/linktree/', 'Enlaces'],
  ['/poliza-de-privacidad/', 'Política de privacidad'],
];

// "Visítanos/" → "visitanos": accents, case and punctuation never decide a match.
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(above + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

// The page whose slug is within a third of its length in edits, closest first.
function closestPage(segment) {
  const word = fold(segment);
  if (!word) return null;
  let best = null;
  for (const [path, label] of PAGES) {
    const slug = fold(path);
    const d = editDistance(word, slug);
    if (d <= Math.max(1, Math.floor(slug.length / 3)) && (!best || d < best.d)) best = { path, label, d };
  }
  return best;
}

function initNotFound() {
  const note = document.querySelector('[data-nf-note]');
  if (!note || /^\/404(\.html)?$/.test(location.pathname)) return;
  let address = location.pathname;
  try { address = decodeURI(address); } catch { /* malformed escapes: show it as typed */ }
  const match = closestPage(address.split('/').find(Boolean) ?? '');
  render(note, html`No encontramos <span class="nf-hero__url">${location.host}${address}</span>.${
    match ? html` ¿Buscabas <a href="${match.path}">${match.label}</a>?` : ''}`);
  note.hidden = false;
}

initNotFound();
