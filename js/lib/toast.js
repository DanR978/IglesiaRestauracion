/* ============================================================================
 * /js/lib/toast.js — the public site's notices, as a stack (D-044)
 * ----------------------------------------------------------------------------
 * The newest notice sits in front; older ones tuck behind it, smaller, so the
 * stack shows how many there are. Pointing at the stack (or tabbing into it)
 * spreads it out and pauses the timers; a sideways swipe dismisses a notice.
 * A success notice draws its checkmark (js/components/check-draw.js).
 * Styles: css/components/toast.css. The admin has its own toast (admin/ui.js).
 *
 * Usage:
 *   import { showToast } from '/js/lib/toast.js';
 *   showToast('¡Mensaje enviado!');                    // success
 *   showToast('No se pudo enviar.', { ok: false });    // error
 *   showToast('…', { ms: 0 });                         // stays until closed
 * ========================================================================== */
import { checkDraw } from '/js/components/check-draw.js';

const SHOWN = 3;        // notices visible in the stack; the rest wait behind
const KEPT = 5;         // older than this are dropped
const GAP = 10;         // px between notices when the stack is spread
const PEEK = 12;        // px each notice behind shows above the one in front
const SWIPE_OUT = 80;   // px of sideways drag that dismisses

const ALERT_ICON = '<svg class="toast__alert" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
  + '<circle cx="12" cy="12" r="10"/><path d="M12 7v6"/><path d="M12 16.5v.5"/></svg>';
const CLOSE_ICON = '<svg class="toast__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
  + '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

const toasts = [];      // live notices, oldest first: { el, timer, left, started, ms, closing }
let root = null;
let spread = false;

function getRoot() {
  if (root?.isConnected) return root;
  root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    document.body.appendChild(root);
  }
  // setAttribute: aria-* are attributes, not properties.
  root.setAttribute('aria-live', 'polite');
  root.setAttribute('aria-relevant', 'additions');
  root.addEventListener('mouseenter', () => setSpread(true));
  root.addEventListener('mouseleave', () => setSpread(false));
  root.addEventListener('focusin', () => setSpread(true));
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) setSpread(false); });
  return root;
}

function setSpread(on) {
  if (spread === on) return;
  spread = on;
  root.classList.toggle('is-spread', on);
  for (const t of toasts) (on ? pause : resume)(t);
  layout();
}

/** Place every notice: the newest at the bottom, the others behind or above. */
function layout() {
  if (!root) return;
  const live = toasts.filter((t) => !t.closing);
  let y = 0;
  let front = 0;
  live.forEach((t, k) => {
    const i = live.length - 1 - k;                  // 0 = the newest
    t.el.style.setProperty('--i', i);
    t.el.toggleAttribute('data-front', i === 0);
    t.el.toggleAttribute('data-behind', i >= SHOWN);
  });
  for (let i = 0; i < live.length; i++) {
    const t = live[live.length - 1 - i];
    if (i === 0) front = t.el.offsetHeight;
    t.el.style.setProperty('--y', `${y}px`);
    y += t.el.offsetHeight + GAP;
  }
  // Collapsed, the notices behind take the front one's height and only peek.
  root.style.setProperty('--front-h', `${front}px`);
  const stacked = front + Math.min(Math.max(live.length - 1, 0), SHOWN - 1) * PEEK;
  root.style.height = `${spread ? Math.max(0, y - GAP) : stacked}px`;
}

function pause(t) {
  if (!t.timer) return;
  clearTimeout(t.timer);
  t.timer = null;
  t.left -= Date.now() - t.started;
}

function resume(t) {
  if (t.timer || !t.ms || t.closing) return;
  t.started = Date.now();
  t.timer = setTimeout(() => dismiss(t), Math.max(1500, t.left));
}

function dismiss(t, direction = 0) {
  if (t.closing) return;
  t.closing = true;
  clearTimeout(t.timer);
  t.el.style.setProperty('--out-x', `${direction * 120}%`);
  t.el.classList.add('is-out');
  let gone = false;
  const done = () => {
    if (gone) return;
    gone = true;
    t.el.remove();
    toasts.splice(toasts.indexOf(t), 1);
    if (!toasts.length && spread) setSpread(false);
    layout();
  };
  t.el.addEventListener('transitionend', (e) => { if (e.target === t.el && e.propertyName === 'opacity') done(); });
  setTimeout(done, 500);                            // no transition (reduced motion)
  layout();
}

/** Sideways drag on a notice; far enough and it leaves that way. */
function swipeable(t) {
  let startX = null;
  let dx = 0;
  t.el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.toast__close')) return;
    startX = e.clientX;
    dx = 0;
    t.el.setPointerCapture(e.pointerId);
    t.el.classList.add('is-dragging');
  });
  t.el.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    dx = e.clientX - startX;
    t.el.style.setProperty('--drag', `${dx}px`);
  });
  const end = () => {
    if (startX === null) return;
    startX = null;
    t.el.classList.remove('is-dragging');
    if (Math.abs(dx) > SWIPE_OUT) dismiss(t, Math.sign(dx));
    else t.el.style.setProperty('--drag', '0px');
  };
  t.el.addEventListener('pointerup', end);
  t.el.addEventListener('pointercancel', end);
}

export function showToast(msg, { ok = true, ms = 4000 } = {}) {
  const host = getRoot();

  const el = document.createElement('div');
  el.className = `toast ${ok ? 'toast--ok' : 'toast--err'}`;

  const mark = document.createElement('span');
  mark.className = 'toast__mark';
  mark.innerHTML = ok ? checkDraw() : ALERT_ICON;

  const text = document.createElement('p');
  text.className = 'toast__msg';
  text.textContent = msg;

  const btn = document.createElement('button');
  btn.className = 'toast__close';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Cerrar aviso');
  btn.innerHTML = CLOSE_ICON;

  el.append(mark, text, btn);
  host.appendChild(el);

  const t = { el, timer: null, left: ms, started: Date.now(), ms, closing: false };
  toasts.push(t);
  btn.addEventListener('click', () => dismiss(t));
  swipeable(t);

  // Over the limit: the oldest goes.
  const live = toasts.filter((x) => !x.closing);
  if (live.length > KEPT) dismiss(live[0]);

  layout();
  // Next frame it rises into place from below (.toast without .is-in).
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
  if (!spread) resume(t);
}

window.showToast = window.showToast || showToast;
export default { showToast };
