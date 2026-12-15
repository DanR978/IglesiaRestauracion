/* ============================================================================
 * /js/app/intro.js — the homepage welcome (D-042)
 * ----------------------------------------------------------------------------
 * Runs only when the head boot script set html.intro (homepage, first visit
 * in this tab, motion allowed, no #hash; ?intro=1 forces it, ?intro=0 skips).
 * ≈2.6s: the mark's outline traces in gold, fills cream, the name and
 * "Amar hasta restaurar" rise, then the night parts along the horizon and the
 * hero's own entrance plays underneath (ird:intro-reveal).
 * Holidays add one greeting line and a small glyph. Skip: button, Esc, click.
 * Never a navigation wipe — this is the only full-screen moment on the site.
 *
 * Usage: <script type="module" src="/js/app/intro.js"> (index.html only).
 * ========================================================================== */
import { lockScroll, unlockScroll, setInert } from './a11y.js';
import { getSeason, seasonGlyph } from './season-ui.js';
import { SEASON_CONTENT } from '/js/lib/season-content.js';

const root = document.documentElement;
const PAGE = 'a.skip-link, header, main, footer, .mobile-bar, .whatsapp-fab, .floating-ui__peek';
const T0 = performance.now();

function markSeen() {
  try { sessionStorage.setItem('ird.intro', '1'); } catch { /* private mode: plays again next load */ }
}

function cancel() {
  root.classList.remove('intro');
  markSeen();
  document.dispatchEvent(new Event('ird:intro-reveal'));
}

function markSvg() {
  const symbol = document.getElementById('ird-mark');
  if (!symbol) return null;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 2142 858');
  svg.setAttribute('class', 'intro__mark');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const fill = symbol.firstElementChild.cloneNode(true);
  const trace = symbol.firstElementChild.cloneNode(true);
  fill.querySelector('path').setAttribute('class', 'intro__fill');
  const tracePath = trace.querySelector('path');
  tracePath.setAttribute('class', 'intro__trace');
  tracePath.setAttribute('pathLength', '1');
  tracePath.removeAttribute('fill');
  svg.append(fill, trace);
  return svg;
}

function build() {
  const season = getSeason();
  const holiday = season.holiday ? SEASON_CONTENT[season.holiday] : null;

  const overlay = document.createElement('div');
  overlay.id = 'ird-intro';
  overlay.className = 'intro';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Bienvenida a Iglesia Restauración Divina');
  overlay.innerHTML = `
    <div class="intro__half intro__half--top grain"></div>
    <div class="intro__half intro__half--bottom grain"></div>
    <div class="intro__stage">
      <p class="sr-only">Iglesia Restauración Divina. Amar hasta restaurar.</p>
      <div class="intro__words" aria-hidden="true">
        <span class="intro__line"><span class="intro__name">Iglesia Restauración Divina</span></span>
        <span class="intro__line"><span class="intro__tagline">Amar hasta restaurar</span></span>
      </div>
    </div>
    <button type="button" class="intro__skip">Saltar intro</button>`;

  const mark = markSvg();
  if (mark) overlay.querySelector('.intro__stage').prepend(mark);
  if (holiday) {
    const greeting = document.createElement('p');
    greeting.className = 'intro__greeting';
    greeting.innerHTML = seasonGlyph(holiday.glyph);
    greeting.append(`${holiday.name}: ${holiday.greeting}`);
    overlay.querySelector('.intro__stage').append(greeting);
  }
  return overlay;
}

function play() {
  const overlay = build();
  document.body.append(overlay);
  root.classList.remove('intro');
  lockScroll();
  setInert(PAGE, true);

  const skipBtn = overlay.querySelector('.intro__skip');
  skipBtn.focus({ preventScroll: true });

  const $ = (s) => overlay.querySelector(s);
  const all = (s) => [...overlay.querySelectorAll(s)];
  const ease = 'cubic-bezier(.22, 1, .36, 1)';
  const inOut = 'cubic-bezier(.65, 0, .35, 1)';
  const curtain = 'cubic-bezier(.76, 0, .24, 1)';
  const anims = [];
  const run = (el, frames, opts) => { if (el) anims.push(el.animate(frames, { fill: 'both', ...opts })); };

  run(skipBtn, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  run($('.intro__trace'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: 100, duration: 1000, easing: inOut });
  run($('.intro__fill'), [{ opacity: 0 }, { opacity: 1 }], { delay: 800, duration: 500, easing: ease });
  run($('.intro__trace'), [{ opacity: 1 }, { opacity: 0 }], { delay: 1100, duration: 300 });
  all('.intro__line > span').forEach((el, i) =>
    run(el, [{ transform: 'translateY(110%)' }, { transform: 'none' }], { delay: 1150 + i * 90, duration: 600, easing: ease }));
  run($('.intro__greeting'), [{ opacity: 0 }, { opacity: 1 }], { delay: 1300, duration: 400, easing: ease });

  let exiting = false;
  const exit = (fast = false) => {
    if (exiting) return;
    exiting = true;
    const k = fast ? 0.5 : 1;
    anims.forEach((a) => a.finish());
    document.dispatchEvent(new Event('ird:intro-reveal'));
    setInert(PAGE, false);
    unlockScroll();
    markSeen();
    $('.intro__stage').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 * k, fill: 'forwards' });
    skipBtn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 * k, fill: 'forwards' });
    $('.intro__half--top').animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: 650 * k, easing: curtain, fill: 'forwards' });
    const last = $('.intro__half--bottom').animate([{ transform: 'none' }, { transform: 'translateY(101%)' }], { duration: 650 * k, easing: curtain, fill: 'forwards' });
    last.finished.then(() => {
      const hadFocus = overlay.contains(document.activeElement);
      overlay.remove();
      if (hadFocus) document.getElementById('main')?.focus({ preventScroll: true });
    });
  };

  const timer = setTimeout(() => exit(), 1900);
  const skip = () => { clearTimeout(timer); exit(true); };
  overlay.addEventListener('click', skip);
  overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') skip(); });
}

if (root.classList.contains('intro')) {
  // Too late (slow load) or a background tab: don't hold the page hostage.
  if (document.hidden || T0 > 1000 || !document.getElementById('ird-mark')) cancel();
  else play();
}
