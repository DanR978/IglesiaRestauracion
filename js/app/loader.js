/* ============================================================================
 * /js/app/loader.js — lifts «el hilo» and lowers it again on the way out (D-042)
 * ----------------------------------------------------------------------------
 * The boot script in every head (scripts/build-heads.mjs) adds html.is-loading
 * before first paint on a session's first page, after an internal link and on
 * back/forward (data-loader="first" | "nav" | "back"), and the CSS draws the
 * mark from the left end of the horizon to the right (css/components/loader.css).
 * This module lifts the loader once the page can be shown AND the mark is
 * whole — every load has a beginning and an end. Following an internal link
 * lowers it and leaves the click time in sessionStorage, so the next page
 * continues the same drawing instead of starting over. Pages frozen into the
 * back/forward cache come back covered and draw again.
 *
 * Announces `ird:loaded` on document once the page is uncovered.
 *
 * Usage: loaded by /js/app/site.js — no exports.
 * ========================================================================== */

const root = document.documentElement;
const NAV_KEY = 'ird.nav';
// Must match the ird-draw keyframes: drawn by 55.6% of the cycle (2.5 s),
// whole until 68.9%.
const CYCLE_MS = 4500;
const WHOLE_FROM = 0.556 * CYCLE_MS;
const WHOLE_UNTIL = 0.689 * CYCLE_MS - 80;
const LIFT_MS = 420;
// A page that never settles still uncovers after this long.
const MAX_WAIT_MS = 2600;
// Lowered for a link the browser never followed (cancelled, blocked): lift again.
const STUCK_MS = 8000;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function safeSession(fn) {
  try { return fn(window.sessionStorage); } catch { return null; }
}

let _lifting = false;

function lift() {
  if (_lifting || !root.classList.contains('is-loading')) return;
  _lifting = true;
  root.classList.remove('is-entering');
  root.classList.add('is-lifting');
  setTimeout(() => {
    root.classList.remove('is-loading', 'is-lifting');
    delete root.dataset.loader;
    _lifting = false;
    document.dispatchEvent(new CustomEvent('ird:loaded'));
  }, LIFT_MS);
}

function domReady() {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
}

// The page is ready when its text has its fonts and its hero picture can paint.
function pageReady() {
  const fonts = document.fonts?.ready ?? Promise.resolve();
  const hero = domReady().then(() => {
    const img = document.querySelector('[data-hero] img');
    return img?.decode ? img.decode().catch(() => {}) : undefined;
  });
  return Promise.all([domReady(), fonts, hero]);
}

// How long until the drawing is whole again (0 if it is whole now).
function untilWhole() {
  const line = document.querySelector('.ird-loader__pen');
  const anim = line?.getAnimations?.().find((a) => a.animationName === 'ird-draw');
  const t = Number(anim?.currentTime);
  if (!anim || !Number.isFinite(t)) return 0;
  const phase = t % CYCLE_MS;
  if (phase < WHOLE_FROM) return WHOLE_FROM - phase;
  if (phase <= WHOLE_UNTIL) return 0;
  return CYCLE_MS - phase + WHOLE_FROM;
}

async function liftWhenReady() {
  await Promise.race([pageReady(), delay(MAX_WAIT_MS)]);
  const wait = untilWhole();
  if (wait > 0) await delay(wait);
  lift();
}

function lower(reason) {
  root.style.setProperty('--loader-elapsed', '0ms');
  root.dataset.loader = reason;
  root.classList.remove('is-lifting');
  root.classList.add('is-loading', 'is-entering');
}

// Only plain, same-tab navigations to another page of this site.
function followsToPage(event, link) {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (link.hasAttribute('download') || link.dataset.noLoader !== undefined) return false;
  const target = link.getAttribute('target');
  if (target && target !== '_self') return false;
  let url;
  try { url = new URL(link.href, location.href); } catch { return false; }
  if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return false;
  if (url.pathname === location.pathname && url.search === location.search) return false;
  // Files (PDFs, calendars, images) open or download; they are not pages.
  if (/\.(?!html?$)[a-z0-9]{2,5}$/i.test(url.pathname)) return false;
  return true;
}

function onClick(event) {
  const link = event.target.closest?.('a[href]');
  if (!link || !followsToPage(event, link)) return;
  safeSession((s) => s.setItem(NAV_KEY, String(Date.now())));
  lower('nav');
  setTimeout(() => {
    if (document.visibilityState !== 'visible' || !root.classList.contains('is-loading')) return;
    safeSession((s) => s.removeItem(NAV_KEY));
    lift();
  }, STUCK_MS);
}

function init() {
  if (reducedMotion()) {
    root.classList.remove('is-loading', 'is-entering', 'is-lifting');
    return;
  }

  if (root.classList.contains('is-loading')) liftWhenReady();

  document.addEventListener('click', onClick);

  // Frozen into the back/forward cache: come back covered, draw, then lift.
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) lower('back');
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (!root.classList.contains('is-loading')) lower('back');
    root.classList.remove('is-entering');
    liftWhenReady();
  });
}

init();
