/* ============================================================================
 * /js/pages/not-found.js — the 404's broken horizon (D-042)
 * ----------------------------------------------------------------------------
 * The horizon line has a gap. Drag the handle across it (or press "Volver al
 * camino") and the gap joins in gold, revealing the ways back.
 *
 * Progressive: the page's resting state (no JS, a failed module, reduced
 * motion) is the line already joined with every link visible. Only this
 * module breaks the line, and it does so last, once everything is wired.
 *
 * Usage: <script type="module" src="/js/pages/not-found.js"></script>
 *   markup: [data-nf] > [data-nf-path] (svg .nf-path__ground/.nf-path__bridge,
 *   .nf-path__handle[role=slider]), .nf__prompt, .nf__join, .nf__links,
 *   [data-nf-status]
 * ========================================================================== */

// The gap, in viewBox units (the SVG is 1000 × 60, stretched to the page).
const GAP_START = 400;
const GAP_END = 600;
const JOIN_AT = 0.96;
const SAMPLES = 400;
const VIEW_W = 1000;
const VIEW_H = 60;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (n) => Math.min(1, Math.max(0, n));

function initNotFound() {
  const root = document.querySelector('[data-nf]');
  const wrap = root?.querySelector('[data-nf-path]');
  const svg = wrap?.querySelector('svg');
  const ground = wrap?.querySelector('.nf-path__ground');
  const reach = wrap?.querySelector('.nf-path__reach');
  const handle = wrap?.querySelector('.nf-path__handle');
  const prompt = root?.querySelector('.nf__prompt');
  const joinBtn = root?.querySelector('.nf__join');
  const status = root?.querySelector('[data-nf-status]');
  const firstLink = root?.querySelector('.nf__links a');
  if (!svg || !ground || !reach || !handle || !prompt || !joinBtn) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const total = ground.getTotalLength();
  if (!total) return;

  // Samples along the curve; x only ever increases, so x → y by search.
  const lut = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const pt = ground.getPointAtLength((i / SAMPLES) * total);
    lut.push({ x: pt.x, y: pt.y });
  }

  function yAt(x) {
    let lo = 0;
    let hi = lut.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lut[mid].x < x) lo = mid; else hi = mid;
    }
    const a = lut[lo];
    const b = lut[hi];
    return b.x === a.x ? a.y : a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
  }

  let progress = 0;
  let joined = false;
  let frame = 0;

  function paint(p) {
    progress = clamp01(p);
    const x = GAP_START + progress * (GAP_END - GAP_START);
    reach.setAttribute('width', String(x - GAP_START));
    const box = svg.getBoundingClientRect();
    handle.style.setProperty('--nf-x', `${(x / VIEW_W) * box.width}px`);
    handle.style.setProperty('--nf-y', `${(yAt(x) / VIEW_H) * box.height}px`);
    const pct = Math.round(progress * 100);
    handle.setAttribute('aria-valuenow', String(pct));
    handle.setAttribute('aria-valuetext', pct >= 100 ? 'La línea está unida' : `Línea unida al ${pct} por ciento`);
  }

  function animateTo(target, duration, done) {
    cancelAnimationFrame(frame);
    const from = progress;
    const start = performance.now();
    const step = (now) => {
      const t = clamp01((now - start) / duration);
      paint(from + (target - from) * easeInOut(t));
      if (t < 1) frame = requestAnimationFrame(step);
      else done?.();
    };
    frame = requestAnimationFrame(step);
  }

  function join() {
    if (joined) return;
    joined = true;
    cancelAnimationFrame(frame);
    paint(1);
    const hadFocus = root.contains(document.activeElement);
    root.classList.add('is-joined');
    handle.hidden = true;
    prompt.hidden = true;
    if (status) status.textContent = 'Volviste al camino. Elige a dónde ir.';
    if (hadFocus) firstLink?.focus();
  }

  function setOrJoin(p) {
    if (joined) return;
    cancelAnimationFrame(frame);
    paint(p);
    if (progress >= JOIN_AT) join();
  }

  // Pointer drag. touch-action: none on the handle keeps the page from
  // scrolling under the finger; pointer events are not subject to the
  // passive-listener shim in main.js (it only touches touch/wheel).
  let dragging = false;
  const fromPointer = (ev) => {
    const box = svg.getBoundingClientRect();
    const x = ((ev.clientX - box.left) / box.width) * VIEW_W;
    return (x - GAP_START) / (GAP_END - GAP_START);
  };

  handle.addEventListener('pointerdown', (ev) => {
    if (joined || ev.button > 0) return;
    dragging = true;
    handle.setPointerCapture?.(ev.pointerId);
    wrap.classList.add('is-dragging');
    cancelAnimationFrame(frame);
    ev.preventDefault();
  });
  handle.addEventListener('pointermove', (ev) => {
    if (dragging) setOrJoin(fromPointer(ev));
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    wrap.classList.remove('is-dragging');
    if (!joined) animateTo(0, 520);
  };
  handle.addEventListener('pointerup', release);
  handle.addEventListener('pointercancel', release);
  handle.addEventListener('lostpointercapture', release);

  handle.addEventListener('keydown', (ev) => {
    if (joined) return;
    const steps = {
      ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1, PageUp: 0.25, PageDown: -0.25,
    };
    if (ev.key in steps) setOrJoin(progress + steps[ev.key]);
    else if (ev.key === 'Home') setOrJoin(0);
    else if (ev.key === 'End') setOrJoin(1);
    else if (ev.key === 'Enter' || ev.key === ' ') animateTo(1, 700, join);
    else return;
    ev.preventDefault();
  });

  joinBtn.addEventListener('click', () => animateTo(1, 1100, join));

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => paint(progress)).observe(svg);
  } else {
    window.addEventListener('resize', () => paint(progress));
  }

  // Break the line last: if anything above had failed, the page would have
  // stayed in its joined, fully-linked resting state.
  paint(0);
  handle.hidden = false;
  prompt.hidden = false;
  root.classList.add('is-armed');
}

try {
  initNotFound();
} catch (err) {
  document.querySelector('[data-nf]')?.classList.remove('is-armed');
  console.warn('[not-found] init:', err?.message ?? err);
}
