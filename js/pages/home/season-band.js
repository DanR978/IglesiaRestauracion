/* ============================================================================
 * /js/pages/home/season-band.js — the homepage's season or holiday band (D-044)
 * ----------------------------------------------------------------------------
 * What today's church season or holiday is about (js/lib/season-content.js):
 * its name, greeting, verse, a short message and a link (Advent and Christmas
 * point to /navidad/). Stays hidden when the engine has nothing for today.
 * ?temporada=<key> previews any of them (js/lib/seasons.js).
 *
 * Usage (index.html): <section class="home-season" id="homeSeason" hidden></section>
 * ========================================================================== */
import { html, raw } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { getSeason, seasonGlyph } from '/js/app/season-ui.js';
import { SEASON_CONTENT } from '/js/lib/season-content.js';

function init() {
  const host = document.getElementById('homeSeason');
  if (!host) return;
  let content;
  try {
    content = SEASON_CONTENT[getSeason().key];
  } catch (err) {
    console.warn('[season-band]', err?.message ?? err);
    return;
  }
  if (!content) return;
  const { name, greeting, glyph, verse, message, cta } = content;
  render(host, html`
    <div class="home-season__inner">
      <p class="home-season__name"><span class="home-season__glyph">${raw(seasonGlyph(glyph))}</span>${name}</p>
      <h2 class="home-season__title" id="homeSeasonTitle">${greeting}</h2>
      ${verse ? html`<figure class="home-season__verse">
        <blockquote><p>${verse.text}</p></blockquote>
        <figcaption>${verse.ref}</figcaption>
      </figure>` : ''}
      ${message ? html`<p class="home-season__message">${message}</p>` : ''}
      ${cta ? html`<a class="ird-btn ird-btn--gold" href="${cta.href}">${cta.label}</a>` : ''}
    </div>`);
  host.hidden = false;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
