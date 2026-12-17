/* ============================================================================
 * js/pages/discipulado/journey.js — what the two full-screen sections share
 * ----------------------------------------------------------------------------
 * «Cómo empieza un grupo» (./flow.js) and «Cinco niveles» (./growth.js) draw
 * the same inline Lucide icons the same way: every stroke draws on in order
 * (CSS keyframes dscp-draw, staggered by --i), at a 2px line however large
 * the icon is, once the section has been seen.
 *
 * Usage:
 *   staggerStrokes(step.querySelectorAll('.dscp-icon'));   // --i, in order
 *   keepStroke(root.querySelectorAll('.dscp-icon'));       // --sw per icon
 *   whenSeen(root, () => root.classList.add('is-seen'));
 *   if (ownsViewport(root)) { … page-level arrow keys belong to it … }
 * ========================================================================== */

const VIEWBOX = 24;   // Lucide's grid
const STROKE_PX = 2;  // our line: 2px round strokes at any size

/** Numbers the strokes of one group of icons, in document order, for the stagger. */
export function staggerStrokes(icons) {
  let i = 0;
  for (const svg of icons) {
    for (const shape of svg.children) shape.style.setProperty('--i', String(i++));
  }
}

/** Keeps each icon's stroke at STROKE_PX: --sw is that width in the icon's own units. */
export function keepStroke(icons) {
  const list = [...icons];
  const set = (svg) => {
    const w = svg.getBoundingClientRect().width;
    if (w > 0) svg.style.setProperty('--sw', ((STROKE_PX * VIEWBOX) / w).toFixed(3));
  };
  list.forEach(set);
  if (!('ResizeObserver' in window)) return;
  const ro = new ResizeObserver((entries) => entries.forEach((en) => set(en.target)));
  list.forEach((svg) => ro.observe(svg));
}

/** Runs `cb` once, the first time half the screen (or half of `root`) shows it. */
export function whenSeen(root, cb) {
  if (!('IntersectionObserver' in window)) { cb(); return; }
  const io = new IntersectionObserver((entries) => {
    const seen = entries.some((en) => en.isIntersecting
      && en.intersectionRect.height >= Math.min(window.innerHeight, en.boundingClientRect.height) * 0.5);
    if (!seen) return;
    io.disconnect();
    cb();
  }, { threshold: Array.from({ length: 11 }, (_, k) => k / 10) });
  io.observe(root);
}

/** True when `root` fills most of the viewport (so page-level arrow keys belong to it). */
export function ownsViewport(root) {
  const r = root.getBoundingClientRect();
  const seen = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
  return seen > window.innerHeight * 0.6;
}
