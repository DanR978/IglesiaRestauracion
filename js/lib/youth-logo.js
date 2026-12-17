// js/lib/youth-logo.js
// ─────────────────────────────────────────────────────────────────────────────
// The youth ministry's logo, «I Am Legacy», wherever the site shows youth
// content: the «Ministerio de Jóvenes» section on /lideres/, and youth albums
// (event_type 'youth') in the gallery, the album page and the homepage.
//
// Drawn with <use> from resources/brand/youth-i-am-legacy.svg rather than an
// <img>, so --youth-logo-ink (css/tokens/colors.css) reaches the logo's hands:
// charcoal in light mode, light in dark mode. youthSeal() puts it on a white
// disc for use over a photo, where the hands stay charcoal in both themes.
// Sizes live in css/components/youth-logo.css and the page that places it.
//
// Usage:
//   import { youthLogo, youthSeal, isYouthSection, isYouthAlbum } from '/js/lib/youth-logo.js';
//   html`${isYouthSection(s.name) ? youthLogo('ministry__logo') : ''}`
//   `${isYouthAlbum(a) ? youthSeal('gal-album__seal') : ''}`   // also fine in a plain template
// ─────────────────────────────────────────────────────────────────────────────

import { raw } from '/js/utils/escape.js';

const SRC  = '/resources/brand/youth-i-am-legacy.svg#youth-logo';
const NAME = 'I Am Legacy';
// Leader sections are named in the admin («Ministerio de Jóvenes», «Jóvenes»…),
// so this matches the word, with or without its accent.
const YOUTH_WORDS = /\b(jovenes|juventud|juvenil|youth)\b/;

const _cls = (base, extra) => (extra ? `${base} ${extra}` : base);

function _svg(className, a11y) {
  return `<svg class="${_cls('youth-logo', className)}" viewBox="0 0 364 364"${a11y} focusable="false">`
    + `<use href="${SRC}" width="364" height="364"/></svg>`;
}

/** True for a leaders-directory section that is the youth ministry. */
export function isYouthSection(name) {
  const plain = String(name ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  return YOUTH_WORDS.test(plain);
}

/** True for a gallery album of a youth event. */
export function isYouthAlbum(album) {
  return album?.event_type === 'youth';
}

/** The logo on its own, named for screen readers (it carries the ministry's name). */
export function youthLogo(className = '') {
  return raw(_svg(className, ` role="img" aria-label="${NAME}"`));
}

/** The logo on a white seal, for over a photo. Decorative: beside a «Jóvenes» tag. */
export function youthSeal(className = '') {
  return raw(`<span class="${_cls('youth-seal', className)}" aria-hidden="true">${_svg('', '')}</span>`);
}
