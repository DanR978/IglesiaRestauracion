/* ============================================================================
 * /js/app/motion.js — reveal hooks and «la veta» (D-042)
 * ----------------------------------------------------------------------------
 * Drives the attributes styled in css/utilities/motion.css and seam.css:
 *   [data-reveal]  fade + rise once in view (data-reveal-delay="ms")
 *   [data-rise]    a heading rises as one phrase; data-rise="hero" waits for
 *                  the intro to lift (ird:intro-reveal) when one is playing
 *   [data-lit]     sentences move from muted to ink as they reach the reader
 *   [data-seam]    the gold line, drawn once when it enters view
 * With reduced motion (no html.motion) everything is shown immediately.
 *
 * Usage:
 *   import { refreshMotion } from '/js/app/motion.js';
 *   refreshMotion(container);   // after rendering new markup into the page
 * ========================================================================== */

const root = document.documentElement;
const animate = () => root.classList.contains('motion');

// A stretch of the mark's horizon: two gentle swells, drawn left to right.
const SEAM_SVG = '<svg viewBox="0 0 240 14" preserveAspectRatio="none" focusable="false" aria-hidden="true">'
  + '<path pathLength="1" d="M1 9.5C22 4 40 3.5 62 7.5S103 12.5 126 8.5 170 2.5 196 6.5 226 11 239 8"/></svg>';

let _io = null;
const observer = () => (_io ??= new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    _io.unobserve(entry.target);
    show(entry.target);
  }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.15 }));

function show(el) {
  if (el.hasAttribute('data-seam')) el.classList.add('is-drawn');
  else el.classList.add('is-in');
}

function prepareRise(el) {
  if (el.querySelector(':scope > .rise__inner')) return;
  const inner = document.createElement('span');
  inner.className = 'rise__inner';
  inner.append(...el.childNodes);
  el.append(inner);
}

function prepareSeam(el) {
  if (!el.firstChild) el.innerHTML = SEAM_SVG;
}

function prepareLit(el) {
  if (el.dataset.litReady) return;
  el.dataset.litReady = '1';
  // Sentence spans (not words) so page translation still works.
  const text = el.textContent.trim();
  const sentences = text.match(/[^.!?]+[.!?]+["»”]?\s*|[^.!?]+$/g) ?? [text];
  el.textContent = '';
  for (const s of sentences) {
    const span = document.createElement('span');
    span.className = 'lit';
    span.textContent = s;
    el.append(span);
  }
}

const _lit = new Set();
let _litTicking = false;
function updateLit() {
  _litTicking = false;
  const edge = window.innerHeight * 0.68;
  for (const span of _lit) span.classList.toggle('is-lit', span.getBoundingClientRect().top < edge);
}
function onScrollLit() {
  if (!_litTicking) { _litTicking = true; requestAnimationFrame(updateLit); }
}

function waitForIntro(fn) {
  if (!root.classList.contains('intro') && !document.getElementById('ird-intro')) return fn();
  let done = false;
  const go = () => { if (!done) { done = true; fn(); } };
  document.addEventListener('ird:intro-reveal', go, { once: true });
  setTimeout(go, 3500);
}

export function refreshMotion(scope = document) {
  const on = animate() && 'IntersectionObserver' in window;

  for (const el of scope.querySelectorAll('[data-rise]')) prepareRise(el);
  for (const el of scope.querySelectorAll('[data-seam]')) prepareSeam(el);
  for (const el of scope.querySelectorAll('[data-lit]')) {
    prepareLit(el);
    el.querySelectorAll('.lit').forEach((s) => _lit.add(s));
  }

  for (const el of scope.querySelectorAll('[data-reveal], [data-rise], [data-seam]')) {
    if (el.classList.contains('is-in') || el.classList.contains('is-drawn')) continue;
    const delay = Number(el.dataset.revealDelay);
    if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`);
    if (!on) { show(el); continue; }
    if (el.dataset.rise === 'hero') waitForIntro(() => requestAnimationFrame(() => show(el)));
    else observer().observe(el);
  }

  if (_lit.size) {
    if (on) {
      window.addEventListener('scroll', onScrollLit, { passive: true });
      updateLit();
    } else {
      _lit.forEach((s) => s.classList.add('is-lit'));
    }
  }
}

function init() {
  refreshMotion(document);
  root.classList.add('motion-ok');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
