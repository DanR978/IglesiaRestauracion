/* ============================================================================
 * /js/app/season-ui.js — applies today's season to the page (D-042)
 * ----------------------------------------------------------------------------
 * Resolves the season/holiday in church time (honouring ?temporada= / ?fecha=
 * previews), sets <html data-season-key data-holiday>, fills every
 * [data-season-pill] with the in-season holiday page link, and announces
 * `ird:season` for the spotlight and the intro.
 *
 * Usage:
 *   import { getSeason, seasonGlyph } from '/js/app/season-ui.js';
 *   const s = getSeason();          // { today, season, holiday, key, promotion }
 *   el.innerHTML = seasonGlyph('star');   // trusted static SVG
 * ========================================================================== */
import { currentSeason } from '/js/lib/seasons.js';

let _season = null;

function safeSession() {
  try { return window.sessionStorage; } catch { return null; }
}

export function getSeason() {
  return (_season ??= currentSeason({ search: location.search, storage: safeSession() }));
}

const GLYPH_PATHS = {
  star: 'M12 2.5l2 7.5 7.5 2-7.5 2-2 7.5-2-7.5-7.5-2 7.5-2z',
  candle: 'M9 10.5h6V21H9z M12 10.5V8 M12 2.5c1.6 1.9 1.6 3.4 0 4.6-1.6-1.2-1.6-2.7 0-4.6z',
  sunrise: 'M3 18.5h18 M6.5 18.5a5.5 5.5 0 0 1 11 0 M12 5v3 M5.6 10.6l1.8 1.8 M18.4 10.6l-1.8 1.8',
  cross: 'M12 3v18 M7 8.5h10',
  dawn: 'M12 3v8 M9 6h6 M5.5 19a6.5 6.5 0 0 1 13 0 M2.5 19h19',
  flame: 'M12 21.5c3.9 0 6-2.6 6-5.9 0-3.4-2.9-5.8-3.9-9.6-1.9 1.9-2.9 3.9-2.9 5.8-1-1-1.4-1.9-1.4-2.9C7.2 11 6 13 6 15.6c0 3.3 2.1 5.9 6 5.9z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  shield: 'M12 3l7 3v6c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6z',
  wheat: 'M12 21.5V8 M12 8c-1.9-1-2.9-2.9-2.9-4.9 1.9 0 2.9 1.4 2.9 2.9 0-1.5 1-2.9 2.9-2.9 0 2-1 3.9-2.9 4.9z M12 13c-1.9 0-3.9-1-4.9-2.9 1.9-.5 3.9 0 4.9 1.4 1-1.4 3-1.9 4.9-1.4-1 1.9-3 2.9-4.9 2.9z M12 18c-1.9 0-3.9-1-4.9-2.9 1.9-.5 3.9 0 4.9 1.4 1-1.4 3-1.9 4.9-1.4-1 1.9-3 2.9-4.9 2.9z',
  flake: 'M12 2.5v19 M3.8 7.25l16.4 9.5 M3.8 16.75l16.4-9.5 M9 4l3 2 3-2 M9 20l3-2 3 2',
  sprout: 'M12 21.5V11 M12 11c0-4 3-7 8-7 0 5-3 7-8 7z M12 14.5c0-3-2.5-5-7-5 0 4 2.5 5 7 5z',
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9z M12 1.5v3 M12 19.5v3 M4.6 4.6l2.1 2.1 M17.3 17.3l2.1 2.1 M1.5 12h3 M19.5 12h3 M4.6 19.4l2.1-2.1 M17.3 6.7l2.1-2.1',
  leaf: 'M5 19c0-8.8 6.2-15 15-15 0 8.8-6.2 15-15 15z M5 19l8.5-8.5',
};

/** A static, trusted line glyph (24×24, currentColor). */
export function seasonGlyph(name) {
  const d = GLYPH_PATHS[name];
  if (!d) return '';
  return `<svg class="season-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
}

function apply() {
  const s = getSeason();
  const root = document.documentElement;
  root.dataset.seasonKey = s.key;
  if (s.holiday) root.dataset.holiday = s.holiday;
  else delete root.dataset.holiday;

  for (const pill of document.querySelectorAll('[data-season-pill]')) {
    if (!s.promotion) { pill.hidden = true; continue; }
    pill.href = s.promotion.href;
    pill.textContent = s.promotion.label;
    pill.hidden = false;
  }
  document.dispatchEvent(new CustomEvent('ird:season', { detail: s }));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, { once: true });
else apply();
document.addEventListener('header:ready', apply);
