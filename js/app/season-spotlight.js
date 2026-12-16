/* ============================================================================
 * /js/app/season-spotlight.js — the homepage season band (D-042)
 * ----------------------------------------------------------------------------
 * Fills <section id="seasonSpotlight" hidden> with today's holiday, or the
 * season when there is none: glyph, name, greeting, verse, message and one
 * call to action. Content is the static table in js/lib/season-content.js
 * (honours ?temporada= / ?fecha= through getSeason()).
 *
 * Adviento and Navidad get the one allowed ambient effect, a slow candle glow
 * behind the glyph (css/components/season-spotlight.css). It runs only while
 * the band is on screen and never under reduced motion.
 *
 * Usage: <script type="module" src="/js/app/season-spotlight.js"></script>
 *        — no exports; the section must already be in the page.
 * ========================================================================== */
import { html, raw } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { getSeason, seasonGlyph } from '/js/app/season-ui.js';
import { SEASON_CONTENT } from '/js/lib/season-content.js';

const CANDLE_KEYS = new Set(['adviento', 'navidad']);

function mount() {
  const section = document.getElementById('seasonSpotlight');
  if (!section) return;

  const { key } = getSeason();
  const c = SEASON_CONTENT[key];
  if (!c) return;

  const ambient = CANDLE_KEYS.has(key);
  render(section, html`
    <div class="container season-spotlight__inner">
      <div class="season-spotlight__head">
        <p class="season-spotlight__name">
          <span class="season-spotlight__glyph"${ambient ? raw(' data-ambient="candle"') : ''}>${raw(seasonGlyph(c.glyph))}</span>
          <span>${c.name}</span>
        </p>
        <h2 class="season-spotlight__title" id="seasonSpotlightTitle">${c.greeting}</h2>
      </div>
      <figure class="verse verse--night season-spotlight__verse" data-verse-ref="${c.verse.ref}">
        <blockquote class="verse__text"><p>${c.verse.text}</p></blockquote>
        <figcaption class="verse__ref">${c.verse.ref}</figcaption>
      </figure>
      <div class="season-spotlight__foot">
        <p class="season-spotlight__message">${c.message}</p>
        <a class="ird-btn ird-btn--ghost-light" href="${c.cta.href}">${c.cta.label}</a>
      </div>
    </div>`);

  section.dataset.season = key;
  section.hidden = false;
  if (ambient) watchAmbient(section);
}

// The glow only runs while the band is on screen (no work for an unseen loop).
function watchAmbient(section) {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(([entry]) => {
    section.classList.toggle('is-live', entry.isIntersecting);
  });
  io.observe(section);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
else mount();
