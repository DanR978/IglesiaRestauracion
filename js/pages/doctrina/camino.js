/* ============================================================================
 * /js/pages/doctrina/camino.js — «El camino de lo que creemos» (D-042)
 * ----------------------------------------------------------------------------
 * Enhances the ordered list of seven truths in [data-camino]:
 *   >768px  a road of seven stops above one open panel — an ARIA tablist with
 *           a roving tabindex (←/→, Inicio/Fin; focus moves and selects).
 *   ≤768px  an accordion — each heading holds a button that opens its stop.
 * Without JS the list simply shows every truth in order. The doctrine text
 * lives in the HTML; this module only adds roles, state and the tab buttons.
 *
 * Usage: <script type="module" src="/js/pages/doctrina/camino.js"></script>
 * ========================================================================== */

const WIDE_QUERY = '(min-width: 769px)';

function initCamino(root) {
  const stops = [...root.querySelectorAll('.doc-stop')];
  if (!stops.length) return;
  const parts = stops.map((stop) => ({
    stop,
    head: stop.querySelector('.doc-stop__head'),
    body: stop.querySelector('.doc-stop__body'),
  }));
  const list = root.querySelector('.doc-road__stops');
  const mq = window.matchMedia(WIDE_QUERY);
  let mode = null;
  let current = 0;
  let tablist = null;

  // ── Tabs ────────────────────────────────────────────────────────────────
  function select(i, focus) {
    current = i;
    root.style.setProperty('--doc-progress', String(i / (stops.length - 1)));
    tablist.querySelectorAll('[role="tab"]').forEach((tab, n) => {
      const on = n === i;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      tab.classList.toggle('is-passed', n < i);
      if (on && focus) tab.focus();
    });
    parts.forEach(({ stop }, n) => { stop.hidden = n !== i; });
  }

  function onTabKey(e) {
    const last = stops.length - 1;
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select((next + stops.length) % stops.length, true);
  }

  function toTabs() {
    tablist = document.createElement('div');
    tablist.className = 'doc-road__tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Siete verdades');
    parts.forEach(({ stop, body }, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'doc-tab';
      tab.id = `${stop.id}-tab`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', stop.id);
      const num = document.createElement('span');
      num.className = 'doc-tab__num';
      num.textContent = String(i + 1);
      const label = document.createElement('span');
      label.className = 'doc-tab__label';
      label.textContent = stop.dataset.short || stop.querySelector('.doc-stop__title')?.textContent || '';
      tab.append(num, label);
      tab.addEventListener('click', () => select(i, false));
      tablist.append(tab);
      stop.setAttribute('role', 'tabpanel');
      stop.setAttribute('aria-labelledby', tab.id);
      stop.tabIndex = 0;
      body.hidden = false;
    });
    tablist.addEventListener('keydown', onTabKey);
    root.prepend(tablist);
    // The panels stand in for the list items, so the list stops being one.
    list?.setAttribute('role', 'none');
    root.classList.add('is-tabs');
    select(current, false);
  }

  function fromTabs() {
    tablist?.remove();
    tablist = null;
    root.classList.remove('is-tabs');
    list?.removeAttribute('role');
    root.style.removeProperty('--doc-progress');
    parts.forEach(({ stop }) => {
      stop.hidden = false;
      stop.removeAttribute('role');
      stop.removeAttribute('aria-labelledby');
      stop.removeAttribute('tabindex');
    });
  }

  // ── Accordion ───────────────────────────────────────────────────────────
  function setOpen(part, open) {
    part.toggle.setAttribute('aria-expanded', String(open));
    part.body.hidden = !open;
    // The last stop opened is the one the tabs show if the screen widens.
    if (open) current = parts.indexOf(part);
  }

  function toAccordion() {
    parts.forEach((part, i) => {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'doc-stop__toggle';
      toggle.setAttribute('aria-controls', part.body.id);
      toggle.append(...part.head.childNodes);
      const icon = document.createElement('span');
      icon.className = 'doc-stop__chevron';
      icon.setAttribute('aria-hidden', 'true');
      toggle.append(icon);
      toggle.addEventListener('click', () => setOpen(part, toggle.getAttribute('aria-expanded') !== 'true'));
      part.head.append(toggle);
      part.toggle = toggle;
      setOpen(part, i === current);
    });
    root.classList.add('is-accordion');
  }

  function fromAccordion() {
    parts.forEach((part) => {
      if (!part.toggle) return;
      part.toggle.querySelector('.doc-stop__chevron')?.remove();
      part.head.append(...part.toggle.childNodes);
      part.toggle.remove();
      part.toggle = null;
      part.body.hidden = false;
    });
    root.classList.remove('is-accordion');
  }

  function sync() {
    const next = mq.matches ? 'tabs' : 'accordion';
    if (next === mode) return;
    if (mode === 'tabs') fromTabs();
    if (mode === 'accordion') fromAccordion();
    mode = next;
    if (mode === 'tabs') toTabs();
    else toAccordion();
  }

  mq.addEventListener('change', sync);
  sync();
}

const camino = document.querySelector('[data-camino]');
if (camino) initCamino(camino);
