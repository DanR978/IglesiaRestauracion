/* ============================================================================
 * /js/app/season-sky.js — the season in the air over every page (D-044)
 * ----------------------------------------------------------------------------
 * A fixed, click-through canvas that lets the church calendar fall (or rise)
 * across the site, chosen by the season engine in church time:
 *   invierno: adviento, navidad, año nuevo, reyes   snow
 *   otoño, acción de gracias                         leaves
 *   semana santa                                     palm fronds (Ramos to
 *     Wednesday; still from Jueves Santo to Sábado, out of reverence)
 * Every other season and holiday keeps a clear sky (the owner chose three).
 * It stays clear of the nations band, the «¿Por qué Restauración?» story,
 * embedded players and any [data-sky-quiet] block (the footer is one: flakes
 * over its small print read as specks on the letters).
 * Never runs with reduced motion. A footer button ([data-sky-toggle]) pauses
 * it, remembered on this device (localStorage 'ird.sky' = 'off'). It sleeps
 * while the tab is hidden and caps pixel density and particle count.
 * ?temporada=<key> previews any of them.
 *
 * Usage: loaded by /js/app/chrome.js — no exports.
 * ========================================================================== */
import { getSeason } from '/js/app/season-ui.js';
import { easterSunday, addDays, cmpYmd } from '/js/lib/seasons.js';

const STORE = 'ird.sky';
// Nothing falls over these: the nations band, the story, embedded players.
const QUIET = '#naciones, [data-story], iframe, [data-sky-quiet]';
const EFFECT_BY_KEY = {
  adviento: 'snow', navidad: 'snow', invierno: 'snow', 'ano-nuevo': 'snow', reyes: 'snow',
  otono: 'leaves', 'accion-de-gracias': 'leaves',
  'semana-santa': 'palms',
};

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[(Math.random() * list.length) | 0];
const TAU = Math.PI * 2;

/* Each effect: how many (per viewport area, clamped), how one is born, how it
   moves each frame (dt in seconds), and how it is drawn. `fresh` = scattered
   over the whole screen on start rather than entering from an edge. */
const EFFECTS = {
  snow: {
    count: [36, 100],
    spawn(p, w, h, fresh) {
      const t = Math.random();
      Object.assign(p, { x: rand(0, w), y: fresh ? rand(0, h) : -10, r: 1.1 + 2.3 * t, vy: 16 + 36 * t,
        amp: rand(6, 20), phase: rand(0, TAU), freq: rand(0.25, 0.75), a: 0.4 + 0.5 * t });
    },
    step(p, dt) { p.phase += p.freq * dt; p.y += p.vy * dt; p.x += Math.cos(p.phase) * p.amp * dt; },
    draw(c, p) {
      // A soft white flake with a faint cool halo: snow on the night bands and
      // video, and still visible (never a hollow ring) on the limestone page.
      c.save();
      c.shadowColor = `rgba(31, 58, 66, ${p.a * 0.45})`;
      c.shadowBlur = p.r * 2.2;
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU);
      c.fillStyle = `rgba(255, 255, 255, ${Math.min(1, p.a + 0.15)})`; c.fill();
      c.restore();
    },
  },

  leaves: {
    count: [12, 30],
    colors: ['#C89858', '#A6532E', '#B8862E', '#7A4A2A', '#D2A24C'],
    spawn(p, w, h, fresh) {
      Object.assign(p, { x: rand(0, w), y: fresh ? rand(0, h) : -16, s: rand(6, 11), vy: rand(24, 52),
        amp: rand(16, 40), phase: rand(0, TAU), freq: rand(0.3, 0.7), rot: rand(0, TAU), vr: rand(-2, 2),
        tilt: rand(0, TAU), color: pick(this.colors), a: rand(0.75, 0.95) });
    },
    step(p, dt) { p.phase += p.freq * dt; p.tilt += 1.6 * dt; p.rot += p.vr * dt;
      p.y += p.vy * dt; p.x += Math.sin(p.phase) * p.amp * dt; },
    draw(c, p) {
      const s = p.s;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(p.tilt)));
      c.globalAlpha = p.a; c.fillStyle = p.color;
      c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.9, -s * 0.2, 0, s); c.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s); c.fill();
      c.strokeStyle = 'rgba(60, 30, 10, .35)'; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(0, -s * 0.85); c.lineTo(0, s * 1.25); c.stroke();
      c.restore();
    },
  },

  palms: {
    count: [5, 10],
    spawn(p, w, h, fresh) {
      Object.assign(p, { x: rand(0, w), y: fresh ? rand(0, h) : -40, s: rand(14, 22), vy: rand(16, 30),
        amp: rand(12, 28), phase: rand(0, TAU), freq: rand(0.25, 0.5), rot: rand(-0.6, 0.6), vr: rand(-0.35, 0.35),
        color: Math.random() < 0.5 ? '#6E8B4E' : '#87A35E' });
    },
    step(p, dt) { p.phase += p.freq * dt; p.rot += p.vr * dt; p.y += p.vy * dt; p.x += Math.sin(p.phase) * p.amp * dt; },
    draw(c, p) {
      const s = p.s;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = 0.85;
      c.strokeStyle = p.color; c.lineCap = 'round'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.25, 0, 0, s); c.stroke();
      c.lineWidth = 1.1;
      for (let i = -4; i <= 4; i++) {
        const y = (i / 5) * s, len = s * 0.55 * (1 - Math.abs(i) / 6);
        c.beginPath(); c.moveTo(0, y); c.lineTo(len, y + len * 0.5); c.moveTo(0, y); c.lineTo(-len, y + len * 0.5); c.stroke();
      }
      c.restore();
    },
  },
};

function effectFor(season) {
  const name = EFFECT_BY_KEY[season.key];
  if (name === 'palms') {
    // From Jueves Santo the week turns solemn: nothing in the air.
    const easter = easterSunday(season.today.y);
    if (cmpYmd(season.today, addDays(easter, -3)) >= 0 && cmpYmd(season.today, easter) < 0) return null;
  }
  return name ? EFFECTS[name] : null;
}

function storedOff() {
  try { return localStorage.getItem(STORE) === 'off'; } catch { return false; }
}

function storeOff(off) {
  try { if (off) localStorage.setItem(STORE, 'off'); else localStorage.removeItem(STORE); } catch { /* private mode */ }
}

function start(effect) {
  const canvas = document.createElement('canvas');
  canvas.className = 'season-sky';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return null; }

  let w = 0, h = 0, raf = 0, last = 0, running = false;
  const parts = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [lo, hi] = effect.count;
    const want = Math.round(Math.max(lo, Math.min(hi, (w * h) / 14000)));
    while (parts.length < want) { const p = {}; effect.spawn(p, w, h, true); parts.push(p); }
    parts.length = want;
  };

  // These sections stay clear: nothing is drawn over them.
  const quiet = [...document.querySelectorAll(QUIET)];
  const inQuiet = (p, rects) => rects.some((r) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom);

  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    ctx.clearRect(0, 0, w, h);
    const rects = quiet.map((el) => el.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < h);
    for (const p of parts) {
      effect.step(p, dt, w, h);
      if (p.x < -30) p.x = w + 20; else if (p.x > w + 30) p.x = -20;
      if (p.y > h + 30) effect.spawn(p, w, h, false);
      if (rects.length && inQuiet(p, rects)) continue;
      effect.draw(ctx, p);
    }
    raf = requestAnimationFrame(frame);
  };

  const play = () => {
    if (running || document.visibilityState !== 'visible' || storedOff()) return;
    running = true; canvas.hidden = false; last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const pause = () => { running = false; cancelAnimationFrame(raf); };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? play() : pause()));
  play();
  return {
    play,
    stop() { pause(); ctx.clearRect(0, 0, w, h); canvas.hidden = true; },
  };
}

function wireToggle(sky) {
  for (const btn of document.querySelectorAll('[data-sky-toggle]')) {
    const label = () => {
      const off = storedOff();
      btn.textContent = off ? 'Reanudar animación' : 'Pausar animación';
      btn.setAttribute('aria-pressed', String(off));
    };
    btn.hidden = false;
    label();
    if (btn.dataset.wired) continue;
    btn.dataset.wired = '1';
    btn.addEventListener('click', () => {
      const off = !storedOff();
      storeOff(off);
      if (off) sky.stop(); else sky.play();
      label();
    });
  }
}

function init() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effect = effectFor(getSeason());
  if (!effect || reduced.matches) return;
  const sky = start(effect);
  if (!sky) return;
  if (storedOff()) sky.stop();
  wireToggle(sky);
  // The footer may be inlined after this runs (pages without the build step).
  document.addEventListener('footer:ready', () => wireToggle(sky));
  reduced.addEventListener('change', () => { if (reduced.matches) sky.stop(); });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
