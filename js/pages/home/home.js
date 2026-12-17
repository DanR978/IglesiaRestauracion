/* ============================================================================
 * /js/pages/home/home.js — the homepage's small interactions (D-042)
 * ----------------------------------------------------------------------------
 *   • Season line: when a holiday page is being promoted (getSeason().promotion)
 *     one cream link appears in the hero, e.g. «Adviento: el significado de la
 *     Navidad» → /navidad/. It is static data (js/lib/season-content.js).
 *   • Icons: every [data-draw] icon (Lucide, inlined) draws on once it enters
 *     view (css/pages/home/home.css; reduced motion shows them drawn).
 *   • Sermon wave: «la veta» as a sound wave between the latest message's
 *     title and its player. It breathes gently while in view and rises while
 *     the play button is hovered or focused; under reduced motion it is still.
 *   • Versículo del día: the gold door around the verse is drawn to the box it
 *     surrounds (and redrawn on resize); «Compartir» uses the Web Share API and
 *     falls back to copying the verse, announced through an aria-live line.
 *
 * Usage (index.html):
 *   <p id="homeSeason" hidden></p>            <svg data-draw>…<path pathLength="1">…</svg>
 *   <svg data-sermon-wave viewBox="0 0 600 48"><path/></svg>  (beside #latestSermonPlayer)
 *   <div data-verse-door><svg class="hm-verse__arch"><path pathLength="1"/></svg>…</div>
 *   <button data-verse-share>  <p data-verse-status aria-live="polite">
 *   <script type="module" src="/js/pages/home/home.js"></script>  — no exports.
 * ========================================================================== */
import { html, raw } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { getSeason, seasonGlyph } from '/js/app/season-ui.js';
import { SEASON_CONTENT } from '/js/lib/season-content.js';

const root = document.documentElement;
const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const animate = () => root.classList.contains('motion') && 'IntersectionObserver' in window;

// ── Season line ─────────────────────────────────────────────────────────────
function seasonLine() {
  const host = document.getElementById('homeSeason');
  if (!host) return;
  let season;
  try { season = getSeason(); } catch { return; }
  const promo = season?.promotion;
  if (!promo?.href) return;

  // Today's own content when it points at the promoted page (Adviento → Navidad),
  // else the promoted holiday's.
  const own = SEASON_CONTENT[season.key];
  const c = own?.cta?.href === promo.href ? own : SEASON_CONTENT[promo.key];
  const label = c?.cta?.href === promo.href ? c.cta.label : promo.label;
  const name = c?.name ?? '';
  const text = !name || label.includes(name) ? label : `${name}: ${label.charAt(0).toLowerCase()}${label.slice(1)}`;

  render(host, html`<a href="${promo.href}">${raw(c?.glyph ? seasonGlyph(c.glyph) : '')}<span>${text}</span></a>`);
  host.hidden = false;
}

// ── Line drawings ───────────────────────────────────────────────────────────
function drawings() {
  const items = [...document.querySelectorAll('[data-draw]')];
  if (!items.length) return;
  if (!animate()) { items.forEach((el) => el.classList.add('is-drawn')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      io.unobserve(entry.target);
      entry.target.classList.add('is-drawn');
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.4 });
  items.forEach((el) => io.observe(el));
}

// ── Sermon wave ─────────────────────────────────────────────────────────────
const WAVE_W = 600;
const WAVE_H = 48;
const WAVE_STEPS = 72;
const WAVE_REST = 5;
const WAVE_LIFT = 15;

function wavePath(amp, phase) {
  let d = '';
  for (let i = 0; i <= WAVE_STEPS; i++) {
    const u = i / WAVE_STEPS;
    // A horizon that swells in the middle and settles at both ends.
    const envelope = Math.sin(Math.PI * u) ** 1.4;
    const y = WAVE_H / 2 + amp * envelope * (
      Math.sin(u * 13 + phase) * 0.6
      + Math.sin(u * 29 - phase * 1.6) * 0.28
      + Math.sin(u * 5 + phase * 0.5) * 0.12
    );
    d += `${i ? 'L' : 'M'}${(u * WAVE_W).toFixed(1)} ${y.toFixed(2)}`;
  }
  return d;
}

function sermonWave() {
  const svg = document.querySelector('[data-sermon-wave]');
  const path = svg?.querySelector('path');
  const player = document.getElementById('latestSermonPlayer');
  if (!path) return;

  path.setAttribute('d', wavePath(WAVE_REST, 0.6));
  if (!animate() || reduce?.matches) return;

  let inView = false;
  let lifted = false;
  let amp = WAVE_REST;
  let phase = 0.6;
  let frame = 0;
  let last = 0;

  const tick = (t) => {
    frame = 0;
    const dt = last ? Math.min(64, t - last) : 16;
    last = t;
    phase += dt * 0.0011;
    const target = lifted ? WAVE_LIFT + 3 * Math.sin(t / 260) : WAVE_REST + 2.2 * Math.sin(t / 1400);
    amp += (target - amp) * Math.min(1, dt / 220);
    path.setAttribute('d', wavePath(amp, phase));
    if (inView && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (frame || !inView || document.hidden) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    run();
  }).observe(svg);
  document.addEventListener('visibilitychange', run);

  // It rises while the play button is hovered or focused.
  const onPlay = (e) => !!e.target.closest?.('.lite-video');
  player?.addEventListener('pointerover', (e) => { lifted = onPlay(e); });
  player?.addEventListener('pointerleave', () => { lifted = false; });
  player?.addEventListener('focusin', (e) => { lifted = onPlay(e); });
  player?.addEventListener('focusout', () => { lifted = false; });
}

// ── Versículo del día: the door ─────────────────────────────────────────────
function verseDoor() {
  const door = document.querySelector('[data-verse-door]');
  const svg = door?.querySelector('.hm-verse__arch');
  const path = svg?.querySelector('path');
  if (!path) return;

  const draw = () => {
    const w = door.clientWidth;
    const h = door.clientHeight;
    if (!w || !h) return;
    const r = w / 2 - 1;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    path.setAttribute('d', `M1 ${h}V${r + 1}A${r} ${r} 0 0 1 ${w - 1} ${r + 1}V${h}`);
  };
  draw();
  door.classList.add('has-arch');
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(door);

  if (!animate()) { door.classList.add('is-drawn'); return; }
  const io = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    io.disconnect();
    door.classList.add('is-drawn');
  }, { threshold: 0.35 });
  io.observe(door);
}

// ── Versículo del día: share ────────────────────────────────────────────────
function verseShare() {
  const btn = document.querySelector('[data-verse-share]');
  const status = document.querySelector('[data-verse-status]');
  if (!btn) return;
  const label = btn.textContent.trim();
  let timer = 0;

  const say = (msg) => {
    btn.textContent = msg;
    if (status) status.textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(() => {
      btn.textContent = label;
      if (status) status.textContent = '';
    }, 2400);
  };

  btn.addEventListener('click', async () => {
    const verse = document.getElementById('dailyVerseText')?.textContent.trim() ?? '';
    const ref = document.getElementById('dailyVerseRef')?.textContent.trim() ?? '';
    const url = `${location.origin}/`;
    const text = `${verse}\n${ref} (RVR1960)`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Versículo del día', text, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      say('Copiado');
    } catch {
      say('No se pudo copiar');
    }
  });
}

function init() {
  seasonLine();
  drawings();
  sermonWave();
  verseDoor();
  verseShare();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
