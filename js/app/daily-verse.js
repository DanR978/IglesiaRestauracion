/* ============================================================================
 * /js/app/daily-verse.js — the homepage "Versículo del día" (D-044)
 * ----------------------------------------------------------------------------
 * An RVR1960 verse chosen by the CHURCH date (Lexington midnight, and the
 * ?fecha= preview) from resources/verses/daily-verses.json
 * ({ translation, entries: [{m,d,ref,text}] }). The list holds one verse for
 * every third day of the year, ~120 in all: each shows until the next one, so
 * the site's RVR1960 quotations stay well inside the publisher's 500-verse
 * permission (see /terminos/).
 * During Semana Santa, Resurrección and Pentecostés the season's own verse
 * (js/lib/season-content.js) is shown instead.
 * The HTML ships a fixed verse, so no JS or a failed fetch still shows
 * scripture; this module only replaces it.
 *
 * Usage (index.html):
 *   <p id="dailyVerseDate" hidden></p>
 *   <figure id="dailyVerse" data-verse-ref="…"><blockquote class="verse__text">
 *     <p id="dailyVerseText">…</p></blockquote>
 *     <figcaption id="dailyVerseRef">…</figcaption></figure>
 *   <script type="module" src="/js/app/daily-verse.js"></script>  — no exports.
 * ========================================================================== */
import { churchToday } from '/js/lib/seasons.js';
import { getSeason } from '/js/app/season-ui.js';
import { SEASON_CONTENT } from '/js/lib/season-content.js';

const DATA_URL = '/resources/verses/daily-verses.json';
const SEASON_VERSE = new Set(['semana-santa', 'resurreccion', 'pentecostes']);

function today() {
  try { return getSeason().today ?? churchToday(); } catch { return churchToday(); }
}

function dateLabel({ y, m, d }) {
  const label = new Intl.DateTimeFormat('es', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

async function pickVerse(date) {
  let holiday = null;
  try { holiday = getSeason().holiday; } catch { /* season engine unavailable */ }
  if (holiday && SEASON_VERSE.has(holiday) && SEASON_CONTENT[holiday]?.verse) {
    return SEASON_CONTENT[holiday].verse;
  }
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const entries = data?.entries ?? [];
  const key = (e) => e.m * 100 + e.d;
  const today = key(date);
  // The latest entry on or before today; before the first one, last year's last.
  const entry = entries.filter((e) => key(e) <= today).pop() ?? entries[entries.length - 1];
  return entry ? { ref: entry.ref, text: entry.text } : null;
}

async function init() {
  const textEl = document.getElementById('dailyVerseText');
  const refEl = document.getElementById('dailyVerseRef');
  if (!textEl || !refEl) return;

  const date = today();
  try {
    const verse = await pickVerse(date);
    if (!verse?.text || !verse?.ref) return;
    textEl.textContent = verse.text.replace(/\s+/g, ' ').trim();
    refEl.textContent = verse.ref;
    document.getElementById('dailyVerse')?.setAttribute('data-verse-ref', verse.ref);
    const dateEl = document.getElementById('dailyVerseDate');
    if (dateEl) {
      dateEl.textContent = dateLabel(date);
      dateEl.hidden = false;
    }
  } catch (err) {
    console.warn('[daily-verse]', err?.message ?? err);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
