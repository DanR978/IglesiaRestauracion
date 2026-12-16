/* ============================================================================
 * /js/pages/visitanos/journey.js — the visit page's interactions (D-042)
 * ----------------------------------------------------------------------------
 * 1. «Del estacionamiento a tu asiento»: a role=slider thumb travels a curved
 *    road with five stops and is linked both ways to a scroll-snap row of
 *    cards. Keys: arrows, Home/End, PageUp/PageDown. Pointer: drag or tap the
 *    road. Pointer events + `touch-action: pan-y`, never touch listeners —
 *    main.js forces those passive, so they could not stop the page panning.
 *    Without JS, or with reduced motion, the cards stay a static ordered list
 *    and the road stays hidden.
 * 2. «Copiar dirección»: clipboard copy, confirmed in a polite live region.
 *
 * Usage: <script type="module" src="/js/pages/visitanos/journey.js"></script>
 * ========================================================================== */

// Where each stop sits along the road, as a fraction of its width.
const STOP_X = [0.06, 0.28, 0.5, 0.72, 0.94];
const SAMPLES = 240;
const STATUS_MS = 4000;

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Sample the road once: x (0–1) → y (0–1), both as fractions of the road box.
function sampleRoad(path) {
  const box = path.ownerSVGElement.viewBox.baseVal;
  const total = path.getTotalLength();
  const points = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const p = path.getPointAtLength((total * i) / SAMPLES);
    points.push({ x: (p.x - box.x) / box.width, y: (p.y - box.y) / box.height });
  }
  return (x) => points.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best));
}

function initJourney(section) {
  const road = section.querySelector('[data-journey-road]');
  const thumb = section.querySelector('[data-journey-thumb]');
  const track = section.querySelector('[data-journey-track]');
  const path = section.querySelector('[data-journey-path]');
  if (!road || !thumb || !track || !path) return;

  const cards = [...track.children];
  const stops = [...road.querySelectorAll('.vis-road__stop')];
  const titles = cards.map((card) => card.querySelector('.vis-stop__title')?.textContent.trim() ?? '');
  const max = cards.length;
  if (max !== STOP_X.length || stops.length !== max) return;

  road.hidden = false;
  section.classList.add('is-enhanced');
  track.tabIndex = 0;

  const pointAt = sampleRoad(path);
  const stopPoints = STOP_X.map((x) => pointAt(x));
  stops.forEach((stop, i) => {
    stop.style.setProperty('--x', String(STOP_X[i]));
    stop.style.setProperty('--y', String(stopPoints[i].y));
  });

  let value = 1;
  let autoScroll = false;
  let autoScrollTimer = 0;

  const place = (point) => {
    thumb.style.setProperty('--x', String(point.x));
    thumb.style.setProperty('--y', String(point.y));
    road.style.setProperty('--walked', String(point.x));
  };

  const scrollToCard = (index, smooth) => {
    autoScroll = true;
    clearTimeout(autoScrollTimer);
    autoScrollTimer = setTimeout(() => { autoScroll = false; }, 900);
    track.scrollTo({ left: cards[index].offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
  };

  const setValue = (next, { scroll = true, move = true } = {}) => {
    const n = Math.min(max, Math.max(1, Math.round(next)));
    const changed = n !== value;
    value = n;
    thumb.setAttribute('aria-valuenow', String(n));
    thumb.setAttribute('aria-valuetext', `Paso ${n} de ${max}: ${titles[n - 1]}`);
    thumb.firstElementChild.textContent = String(n);
    cards.forEach((card, i) => {
      card.classList.toggle('is-active', i === n - 1);
      if (i === n - 1) card.setAttribute('aria-current', 'step');
      else card.removeAttribute('aria-current');
    });
    stops.forEach((stop, i) => stop.classList.toggle('is-reached', i < n));
    if (move) place(stopPoints[n - 1]);
    if (scroll && changed) scrollToCard(n - 1, true);
  };

  // Keyboard
  thumb.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[e.key];
    if (step) setValue(value + step);
    else if (e.key === 'Home') setValue(1);
    else if (e.key === 'End') setValue(max);
    else return;
    e.preventDefault();
  });

  // Pointer: the thumb follows the finger along the road, then settles on the nearest stop.
  let dragging = false;
  const fractionFrom = (e) => {
    const rect = road.getBoundingClientRect();
    return Math.min(STOP_X[max - 1], Math.max(STOP_X[0], (e.clientX - rect.left) / rect.width));
  };
  const nearestStop = (x) => STOP_X.reduce((best, sx, i) => (Math.abs(sx - x) < Math.abs(STOP_X[best] - x) ? i : best), 0) + 1;

  road.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    road.setPointerCapture(e.pointerId);
    road.classList.add('is-dragging');
    thumb.focus({ preventScroll: true });
    const x = fractionFrom(e);
    place(pointAt(x));
    setValue(nearestStop(x), { move: false });
  });
  road.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const x = fractionFrom(e);
    place(pointAt(x));
    setValue(nearestStop(x), { move: false });
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    road.classList.remove('is-dragging');
    place(stopPoints[value - 1]);
  };
  road.addEventListener('pointerup', release);
  road.addEventListener('pointercancel', release);
  road.addEventListener('lostpointercapture', release);

  // Cards → road: whichever card has snapped to the start is the current stop.
  let frame = 0;
  track.addEventListener('scroll', () => {
    if (autoScroll) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const left = track.scrollLeft;
      const nearest = cards.reduce((best, card, i) => (
        Math.abs(card.offsetLeft - left) < Math.abs(cards[best].offsetLeft - left) ? i : best), 0);
      setValue(nearest + 1, { scroll: false });
    });
  });
  track.addEventListener('scrollend', () => {
    autoScroll = false;
    clearTimeout(autoScrollTimer);
  });

  // A tap on a card that is peeking in brings it forward.
  track.addEventListener('click', (e) => {
    const card = e.target.closest('.vis-stop');
    if (card && !card.classList.contains('is-active')) setValue(cards.indexOf(card) + 1);
  });

  new ResizeObserver(() => scrollToCard(value - 1, false)).observe(track);

  setValue(1, { scroll: false });
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

function initCopyAddress() {
  const button = document.querySelector('[data-copy-address]');
  const status = document.querySelector('[data-copy-status]');
  if (!button || !status) return;
  let timer = 0;
  button.addEventListener('click', async () => {
    const text = button.dataset.copyAddress;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = legacyCopy(text);
    }
    if (!ok) console.warn('[visitanos] copy address: clipboard unavailable');
    status.classList.toggle('is-error', !ok);
    status.textContent = ok ? 'Copiada' : 'No se pudo copiar. Selecciona la dirección y cópiala a mano.';
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, ok ? STATUS_MS : STATUS_MS * 2);
  });
}

function init() {
  initCopyAddress();
  const section = document.querySelector('[data-journey]');
  if (section && !prefersReducedMotion()) initJourney(section);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
