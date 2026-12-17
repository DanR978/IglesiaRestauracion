/* ============================================================================
 * js/pages/discipulado/growth.js — the five levels, one plant that grows
 * ----------------------------------------------------------------------------
 * The five levels (LEVELS in js/lib/discipleship.js) drive one plant in
 * #niveles, drawn with inline Lucide icons that stand on the same spot, each a
 * little larger than the last: bean (Fundamentos), sprout (Crecimiento), shrub
 * (Discípulo), tree (Servidor), trees (Multiplicador). A range input picks the
 * level: the plant crossfades and draws itself on, the level card crossfades,
 * the numbers under the rail are tap targets, and ←/→ work while the section
 * fills the screen. Without JS the levels stay a list.
 *
 * Usage: initGrowth(document.getElementById('niveles'));
 * ========================================================================== */

import { LEVELS } from '/js/lib/discipleship.js';
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { keepStroke, ownsViewport, staggerStrokes, whenSeen } from './journey.js';

// What the plant is doing at each level (the picture, in one line).
const STAGE_LINE = {
  1: 'Una semilla arraigada en Cristo.',
  2: 'Un brote que busca la luz.',
  3: 'Un árbol joven que se afirma.',
  4: 'Un árbol que da sombra y fruto.',
  5: 'De un árbol nacen otros.',
};

// The shared blurbs use an em dash aside; on this card it reads as a colon.
const blurbText = (s) => s.replace(' — ', ': ');

export function initGrowth(root) {
  if (!root) return;
  const list = root.querySelector('#dscpLevels');
  const control = root.querySelector('[data-growth-control]');
  const range = root.querySelector('#dscpLevelRange');
  const ticks = root.querySelector('.dscp-range__ticks');
  const plants = [...root.querySelectorAll('.dscp-growth__plant')];
  if (!list || !control || !range || !ticks || !plants.length) return;

  render(list, html`<ol class="dscp-growth__list">${LEVELS.map((l) => html`
    <li class="dscp-growth__level" data-level="${l.n}">
      <p class="dscp-growth__num">Nivel ${l.n}</p>
      <h3 class="dscp-growth__name">${l.label}</h3>
      <p class="dscp-growth__line">${STAGE_LINE[l.n] ?? ''}</p>
      <p class="dscp-growth__blurb">${blurbText(l.blurb)}</p>
    </li>`)}</ol>`);
  render(ticks, html`${LEVELS.map((l) => html`<span class="dscp-range__tick" data-level="${l.n}" style="--k: ${l.n - 1}">${l.n}</span>`)}`);

  const items = [...list.querySelectorAll('.dscp-growth__level')];
  const tickEls = [...ticks.querySelectorAll('.dscp-range__tick')];
  plants.forEach((svg) => staggerStrokes([svg]));

  let level = 0;
  function setLevel(n) {
    const next = Math.max(1, Math.min(LEVELS.length, n));
    range.value = String(next);
    if (next === level) return;
    level = next;
    range.setAttribute('aria-valuetext', `Nivel ${level}: ${LEVELS[level - 1].label}`);
    root.style.setProperty('--growth-p', String((level - 1) / (LEVELS.length - 1)));
    const on = (el) => Number(el.dataset.level) === level;
    plants.forEach((svg) => svg.classList.toggle('is-active', on(svg)));
    items.forEach((li) => li.classList.toggle('is-active', on(li)));
    tickEls.forEach((t) => {
      t.classList.toggle('is-active', on(t));
      t.classList.toggle('is-done', Number(t.dataset.level) < level);
    });
  }

  range.addEventListener('input', () => setLevel(Number(range.value)));

  ticks.addEventListener('click', (e) => {
    const t = e.target.closest('[data-level]');
    if (t) setLevel(Number(t.dataset.level));
  });

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const onPage = e.target === document.body || e.target === document.documentElement;
    if (!onPage || !ownsViewport(root)) return;
    e.preventDefault();
    setLevel(level + (e.key === 'ArrowRight' ? 1 : -1));
  });

  setLevel(1);
  control.hidden = false;
  root.classList.add('is-ready');
  list.setAttribute('aria-live', 'polite');
  keepStroke(plants);
  whenSeen(root, () => root.classList.add('is-seen'));
}
