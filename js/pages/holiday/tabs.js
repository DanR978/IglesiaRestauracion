/* ============================================================================
 * /js/pages/holiday/tabs.js — an accessible tablist over static panels
 * ----------------------------------------------------------------------------
 * The markup works without JS: every panel shows and the tab strip stays
 * [hidden]. This turns it into a WAI-ARIA tablist — roving tabindex, arrow
 * keys (Home/End too), automatic activation — and can be turned off again
 * (the Semana Santa stepper becomes an accordion on phones).
 *
 *   <div data-tablist hidden><button data-tab="panel-id">…</button>…</div>
 *   <article id="panel-id">…</article>
 *
 * Usage:
 *   import { createTabs } from './tabs.js';
 *   const tabs = createTabs(stripEl, { initial: 0, onChange: (i) => {} });
 *   tabs.enable(); tabs.disable(); tabs.select(3);
 * ========================================================================== */

export function createTabs(strip, { initial = 0, onChange = () => {} } = {}) {
  const tabs = [...strip.querySelectorAll('[data-tab]')];
  const panels = tabs.map((t) => document.getElementById(t.dataset.tab));
  let current = Math.min(Math.max(initial, 0), tabs.length - 1);
  let enabled = false;

  function select(i, { focus = false } = {}) {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((tab, n) => {
      const on = n === current;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (panels[n]) panels[n].hidden = enabled && !on;
    });
    if (focus) tabs[current].focus();
    onChange(current);
  }

  function onKey(e) {
    const i = tabs.indexOf(e.target);
    if (i === -1) return;
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(next, { focus: true });
  }

  function onClick(e) {
    const i = tabs.indexOf(e.target.closest('[data-tab]'));
    if (i !== -1) select(i);
  }

  function enable() {
    if (enabled) return;
    enabled = true;
    strip.setAttribute('role', 'tablist');
    tabs.forEach((tab, n) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', tab.dataset.tab);
      const panel = panels[n];
      if (!panel) return;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
    });
    strip.addEventListener('keydown', onKey);
    strip.addEventListener('click', onClick);
    strip.hidden = false;
    select(current);
  }

  function disable() {
    if (!enabled) return;
    enabled = false;
    strip.hidden = true;
    strip.removeAttribute('role');
    strip.removeEventListener('keydown', onKey);
    strip.removeEventListener('click', onClick);
    tabs.forEach((tab, n) => {
      ['role', 'aria-controls', 'aria-selected', 'tabindex'].forEach((a) => tab.removeAttribute(a));
      const panel = panels[n];
      if (!panel) return;
      ['role', 'aria-labelledby', 'tabindex'].forEach((a) => panel.removeAttribute(a));
      panel.hidden = false;
    });
  }

  return { enable, disable, select, get current() { return current; } };
}
