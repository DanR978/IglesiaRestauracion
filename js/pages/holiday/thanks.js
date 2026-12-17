/* ============================================================================
 * /js/pages/holiday/thanks.js — «Doy gracias por…» cards on /accion-de-gracias/
 * ----------------------------------------------------------------------------
 * Each card turns over on activation to show a reflection and a verse. The
 * toggle is a real button with aria-pressed; the face that is turned away is
 * hidden from assistive tech. Nothing is stored. Without JS both faces show.
 *
 * Usage:
 *   import { mountThanks } from './thanks.js';
 *   mountThanks(document.querySelector('[data-thanks]'));
 * ========================================================================== */

export function mountThanks(root) {
  if (!root) return;
  for (const card of root.querySelectorAll('.hol-thanks__card')) {
    const button = card.querySelector('.hol-thanks__toggle');
    const front = card.querySelector('.hol-thanks__face--front');
    const back = card.querySelector('.hol-thanks__face--back');
    if (!button || !front || !back) continue;

    const set = (pressed) => {
      button.setAttribute('aria-pressed', String(pressed));
      card.classList.toggle('is-turned', pressed);
      back.inert = !pressed;
      back.setAttribute('aria-hidden', String(!pressed));
    };
    front.setAttribute('aria-hidden', 'true');
    button.hidden = false;
    button.addEventListener('click', () => set(button.getAttribute('aria-pressed') !== 'true'));
    set(false);
  }
  root.classList.add('is-ready');
}
