/* ============================================================================
 * js/pages/discipulado/flow.js — how a group starts, five steps
 * ----------------------------------------------------------------------------
 * Turns the static <ol> of steps in #como-empieza into a full-screen sequence:
 * one step at a time with its icon, a tablist of numerals on la veta (the gold
 * line fills as you advance), Anterior/Siguiente, swipe on touch, and the
 * arrow keys (inside the section, or anywhere once it fills the screen).
 * Without JS the markup stays an ordered list. The icon's draw-on is CSS,
 * keyed off .is-active and html.motion (none under reduced motion).
 *
 * Usage: initFlow(document.getElementById('como-empieza'));
 * ========================================================================== */

import { keepStroke, ownsViewport, staggerStrokes, whenSeen } from './journey.js';

const SWIPE_MIN = 48;      // px of horizontal travel that counts as a swipe
const DRAG_DAMP = 0.35;    // how far the step follows the finger

export function initFlow(root) {
  if (!root) return;
  const steps = [...root.querySelectorAll('.dscp-flow__step')];
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const nav = root.querySelector('[data-flow-nav]');
  const prev = root.querySelector('[data-flow-prev]');
  const next = root.querySelector('[data-flow-next]');
  const live = root.querySelector('[data-flow-live]');
  const stage = root.querySelector('.dscp-flow__steps');
  if (!steps.length || steps.length !== tabs.length || !nav || !stage) return;

  const total = steps.length;
  let current = -1;

  for (const step of steps) staggerStrokes(step.querySelectorAll('.dscp-icon'));

  // The steps become tab panels, so the <ol> stops being a list.
  stage.setAttribute('role', 'presentation');
  steps.forEach((step, i) => {
    step.setAttribute('role', 'tabpanel');
    step.setAttribute('aria-labelledby', tabs[i].id);
  });

  function go(index, { announce = true, focusTab = false } = {}) {
    const to = Math.max(0, Math.min(total - 1, index));
    if (to === current) return;
    current = to;
    steps.forEach((step, i) => {
      const on = i === to;
      step.classList.toggle('is-active', on);
      step.inert = !on;
    });
    tabs.forEach((tab, i) => {
      const on = i === to;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      tab.classList.toggle('is-done', i < to);
    });
    root.style.setProperty('--flow-progress', String(to / (total - 1)));
    prev?.setAttribute('aria-disabled', to === 0 ? 'true' : 'false');
    next?.setAttribute('aria-disabled', to === total - 1 ? 'true' : 'false');
    if (focusTab) tabs[to].focus();
    if (announce && live) {
      const name = steps[to].querySelector('.dscp-flow__name')?.textContent.trim() ?? '';
      const text = steps[to].querySelector('.dscp-flow__text')?.textContent.trim() ?? '';
      live.textContent = `Paso ${to + 1} de ${total}. ${name}. ${text}`;
    }
  }

  // ── Controls ──────────────────────────────────────────────────────────────
  tabs.forEach((tab, i) => tab.addEventListener('click', () => go(i)));

  root.querySelector('[role="tablist"]')?.addEventListener('keydown', (e) => {
    const map = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: total - 1 };
    if (!(e.key in map)) return;
    e.preventDefault();
    e.stopPropagation();
    go(map[e.key], { focusTab: true });
  });

  prev?.addEventListener('click', () => go(current - 1));
  next?.addEventListener('click', () => go(current + 1));

  // Arrow keys from anywhere in the section, or from the page itself while the
  // section fills the screen. Never while typing or inside another widget.
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const t = e.target;
    const inside = root.contains(t);
    const onPage = t === document.body || t === document.documentElement;
    if (!inside && !(onPage && ownsViewport(root))) return;
    if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault();
    go(current + (e.key === 'ArrowRight' ? 1 : -1));
  });

  // ── Swipe (touch and pen; the page still scrolls vertically) ─────────────
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, locked: false };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.locked) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 8) return;
      drag.locked = true;
      root.classList.add('is-dragging');
    }
    drag.dx = dx;
    const atEdge = (dx > 0 && current === 0) || (dx < 0 && current === total - 1);
    steps[current].style.setProperty('--drag', `${dx * (atEdge ? DRAG_DAMP / 3 : DRAG_DAMP)}px`);
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx, locked } = drag;
    drag = null;
    root.classList.remove('is-dragging');
    steps[current].style.removeProperty('--drag');
    if (locked && Math.abs(dx) >= SWIPE_MIN) go(current + (dx < 0 ? 1 : -1));
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  go(0, { announce: false });
  nav.hidden = false;
  root.classList.add('is-ready');
  keepStroke(root.querySelectorAll('.dscp-icon'));
  whenSeen(root, () => root.classList.add('is-seen'));
}
