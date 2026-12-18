/* ============================================================================
 * /js/components/check-draw.js — the checkmark that draws itself (D-044)
 * ----------------------------------------------------------------------------
 * For things that are done: a sent message, a sign-up, a registration. The
 * circle draws, then the check; with reduced motion both are simply there.
 * Styles: css/components/check-draw.css. Colour follows currentColor.
 *
 * Usage:
 *   import { checkDraw } from '/js/components/check-draw.js';
 *   el.innerHTML = checkDraw('sw-thanks__check');   // optional extra class
 * ========================================================================== */

/** The SVG markup (a string; decorative, so hidden from screen readers). */
export function checkDraw(extraClass = '') {
  const cls = extraClass ? `check-draw ${extraClass}` : 'check-draw';
  return `<svg class="${cls}" viewBox="0 0 52 52" aria-hidden="true" focusable="false">`
    + '<circle class="check-draw__circle" cx="26" cy="26" r="23" pathLength="1"/>'
    + '<path class="check-draw__check" d="M15.5 27.5l7 7L37 19.5" pathLength="1"/>'
    + '</svg>';
}
