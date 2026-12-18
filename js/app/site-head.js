/* ============================================================================
 * /js/app/site-head.js — header bar, desktop menu and mobile menu (D-044)
 * ----------------------------------------------------------------------------
 * Markup: src/header.html, inlined into every public page.
 *   [data-site-head]    the fixed bar: .is-solid once the page leaves the top,
 *                       .is-hidden while scrolling down (back on scroll up or
 *                       when anything in it takes focus)
 *   .site-nav__item     desktop (≥1181px) panels: click, or hover with a mouse;
 *                       one open at a time; Esc, a click outside or focus
 *                       leaving the item closes it
 *   [data-next-event]   filled with the next event the first time it is shown
 *   #siteSheet          the mobile (≤1180px) full-screen menu: a modal dialog —
 *                       the rest of the page goes inert, scroll is locked, Esc
 *                       and «Cerrar» close it and focus returns to «Menú»
 *
 * Usage: imported by /js/app/chrome.js — no exports.
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { addDays, churchToday, isoYmd } from '/js/lib/seasons.js';

const DESKTOP = window.matchMedia('(min-width: 1181px)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const SOLID_ON = 80;
const SOLID_OFF = 40;
const HIDE_AFTER = 240;
const HOVER_OPEN_MS = 120;
const HOVER_CLOSE_MS = 260;
const NEXT_EVENT_DAYS = 120;

let head = null;
let sheet = null;
let sheetToggle = null;

let openItem = null;
let sheetOpen = false;

/* ── Bar: solid past the top, out of the way while reading ─────────────── */
function initBar() {
  let solid = false;
  let lastY = window.scrollY;
  let ticking = false;

  const update = () => {
    ticking = false;
    if (sheetOpen) return;
    const y = window.scrollY;
    if (!solid && y > SOLID_ON) { solid = true; head.classList.add('is-solid'); }
    else if (solid && y < SOLID_OFF) { solid = false; head.classList.remove('is-solid'); }
    const goingDown = y > lastY;
    head.classList.toggle('is-hidden', goingDown && y > HIDE_AFTER && !openItem && !head.contains(document.activeElement));
    lastY = y;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  head.addEventListener('focusin', () => head.classList.remove('is-hidden'));
  update();
}

/* ── Desktop panels ─────────────────────────────────────────────────────── */
function setPanel(item, open) {
  const trigger = item.querySelector('.site-nav__trigger');
  const panel = item.querySelector('.site-nav__panel');
  if (open) {
    if (openItem && openItem !== item) setPanel(openItem, false);
    openItem = item;
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    item.classList.add('is-open');
    head.classList.add('has-panel');
    const card = panel.querySelector('[data-next-event]');
    if (card) loadNextEvent(card);
  } else {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    item.classList.remove('is-open');
    if (openItem === item) {
      openItem = null;
      head.classList.remove('has-panel');
    }
  }
}

function initPanels() {
  const items = [...head.querySelectorAll('.site-nav__item')];
  let hoverTimer = 0;

  for (const item of items) {
    const trigger = item.querySelector('.site-nav__trigger');
    trigger.addEventListener('click', () => {
      clearTimeout(hoverTimer);
      setPanel(item, trigger.getAttribute('aria-expanded') !== 'true');
    });
    item.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !DESKTOP.matches) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => setPanel(item, true), openItem ? 0 : HOVER_OPEN_MS);
    });
    item.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { if (openItem === item) setPanel(item, false); }, HOVER_CLOSE_MS);
    });
    item.addEventListener('focusout', (e) => {
      if (openItem === item && !item.contains(e.relatedTarget)) setPanel(item, false);
    });
  }

  document.addEventListener('click', (e) => {
    if (openItem && !openItem.contains(e.target)) setPanel(openItem, false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !openItem) return;
    const trigger = openItem.querySelector('.site-nav__trigger');
    setPanel(openItem, false);
    trigger.focus();
  });
  DESKTOP.addEventListener('change', () => { if (openItem) setPanel(openItem, false); });
}

/* ── The next event, for the Eventos panel ──────────────────────────────── */
// «Viernes, 18 de diciembre, 7:00 PM» — the site writes times as on the schedule.
const eventDay = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/New_York' });
const eventTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });

function eventHref(ev) {
  return ev.kind === 'special'
    ? `/eventos/evento-especial.html?e=${encodeURIComponent(ev.slug ?? '')}`
    : `/eventos/evento.html?id=${encodeURIComponent(ev.id)}`;
}

let nextEventRequested = false;
async function loadNextEvent(card) {
  if (nextEventRequested) return;
  nextEventRequested = true;
  const title = html`<p class="site-nav__card-title">Próximo evento</p>`;
  const calendar = html`<a class="site-nav__card-link" href="/calendario/">Ver el calendario</a>`;
  render(card, html`${title}<div class="loading"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Cargando...</div>`);

  try {
    // Loaded on demand: the menu never waits on (or breaks with) the database.
    const { fetchSeasonEvents } = await import('/js/lib/season-events.js');
    const today = churchToday();
    const { data, error } = await fetchSeasonEvents({
      start: isoYmd(today),
      end: isoYmd(addDays(today, NEXT_EVENT_DAYS)),
    });
    if (error) throw new Error(error);
    const now = Date.now();
    const ev = data.find((e) => e.startsAt && e.startsAt.getTime() >= now);
    if (!ev) {
      render(card, html`${title}<p class="site-nav__card-text">No hay eventos anunciados para las próximas semanas.</p>${calendar}`);
      return;
    }
    const when = `${eventDay.format(ev.startsAt)}, ${eventTime.format(ev.startsAt)}`;
    render(card, html`${title}
      <a class="site-nav__event" href="${eventHref(ev)}">
        <span class="site-nav__event-name">${ev.title}</span>
        <span class="site-nav__event-when">${when.charAt(0).toUpperCase() + when.slice(1)}</span>
        ${ev.location ? html`<span class="site-nav__event-where">${ev.location}</span>` : ''}
      </a>
      ${calendar}`);
  } catch (err) {
    console.warn('[site-head] next event:', err?.message ?? err);
    render(card, html`${title}<p class="site-nav__card-text">No pudimos cargar el próximo evento.</p>${calendar}`);
  }
}

/* ── Mobile sheet ───────────────────────────────────────────────────────── */
let lastFocus = null;
let lockedY = 0;
let inerted = [];

function setInert(on) {
  if (!on) {
    inerted.forEach((el) => { el.inert = false; });
    inerted = [];
    return;
  }
  const header = sheet.closest('header') ?? sheet.parentElement;
  const outside = [...document.body.children].filter((el) => el !== header && !/^(SCRIPT|LINK|STYLE|TEMPLATE)$/.test(el.tagName));
  const inside = [...header.children].filter((el) => el !== sheet && !el.contains(sheet));
  inerted = [...outside, ...inside].filter((el) => el instanceof HTMLElement && !el.inert);
  inerted.forEach((el) => { el.inert = true; });
}

function lockScroll(on) {
  const body = document.body;
  if (on) {
    lockedY = window.scrollY;
    body.style.setProperty('--lock-top', `-${lockedY}px`);
    document.documentElement.classList.add('is-scroll-locked');
  } else {
    document.documentElement.classList.remove('is-scroll-locked');
    body.style.removeProperty('--lock-top');
    window.scrollTo(0, lockedY);
  }
}

function openSheet() {
  if (sheetOpen) return;
  sheetOpen = true;
  lastFocus = document.activeElement;
  sheet.hidden = false;
  sheetToggle.setAttribute('aria-expanded', 'true');
  lockScroll(true);
  setInert(true);
  // Next frame, so the reveal transition starts from the closed state.
  requestAnimationFrame(() => sheet.classList.add('is-open'));
  sheet.querySelector('[data-sheet-close]')?.focus();
}

function closeSheet({ restoreFocus = true } = {}) {
  if (!sheetOpen) return;
  sheetOpen = false;
  sheet.classList.remove('is-open');
  sheetToggle.setAttribute('aria-expanded', 'false');
  setInert(false);
  lockScroll(false);
  const hide = () => { if (!sheetOpen) sheet.hidden = true; };
  if (REDUCED.matches) hide();
  else {
    sheet.addEventListener('transitionend', hide, { once: true });
    setTimeout(hide, 600);
  }
  if (restoreFocus) (lastFocus && document.contains(lastFocus) ? lastFocus : sheetToggle).focus();
}

function initSheet() {
  sheetToggle.addEventListener('click', () => (sheetOpen ? closeSheet() : openSheet()));
  sheet.querySelector('[data-sheet-close]')?.addEventListener('click', () => closeSheet());
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
  });
  // Following a link (same-page anchors included) closes the menu first.
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) closeSheet({ restoreFocus: false });
  });
  DESKTOP.addEventListener('change', (e) => { if (e.matches) closeSheet({ restoreFocus: false }); });
}

// Most pages have the header inlined at build time; the few that fetch it at
// runtime (js/include.js) announce it with 'header:ready'.
function init() {
  head = document.querySelector('[data-site-head]');
  sheet = document.getElementById('siteSheet');
  sheetToggle = document.getElementById('siteSheetToggle');
  if (head && !head.dataset.wired) {
    head.dataset.wired = '1';
    initBar();
    initPanels();
  }
  if (sheet && sheetToggle && !sheet.dataset.wired) {
    sheet.dataset.wired = '1';
    initSheet();
  }
}

init();
document.addEventListener('header:ready', init);
