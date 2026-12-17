// js/pages/eventos/hub.js
// ─────────────────────────────────────────────────────────────────────────────
// Unified public events hub — three views in one page (Church Center style):
//   • Lista   — Destacado + the month (mini calendar, folded on phones) + agenda
//   • Mes     — full month grid (shared CalendarGrid)
//   • Galería — the flyers, small, two across on phones
// Plus a category filter. Merges three sources:
//   calendar_events (recurring activities) · events (special) · special_events
//   (registration events — shown with a "Inscripciones disponibles" badge).
// This replaces the old /eventos list AND folds in /calendario (Month view).
// Agenda rows use the shared .event__* look (css/sections/events.css).
// ─────────────────────────────────────────────────────────────────────────────

import { sb }           from '/js/lib/supabase.js';
import { CalendarGrid } from '/js/components/CalendarGrid.js';
import { esc }          from '/js/utils/escape.js';
import { $ }            from '/js/utils/dom.js';
import { renderRichText, htmlIsEmpty } from '/js/lib/sanitize-html.js';
import { eventPhase, isRegistrationOpen, PHASE_LABEL } from '/js/lib/special-events.js';
import { pad2 as pad, ymd } from '/js/utils/date.js';

const DAYS_S = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAYS_L = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MONTHS_S = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const CATS = {
  servicio:       'Servicio',
  estudio:        'Estudio Bíblico',
  oracion:        'Oración',
  evangelizacion: 'Evangelización',
  especial:       'Especial',
  registro:       'Con inscripción',
  otro:           'Otro',
};
// A row names its place only when it isn't the church itself.
const AT_CHURCH = /2601\s+clays\s+mill/i;


const todayYMD = () => { const t = new Date(); return ymd(t.getFullYear(), t.getMonth(), t.getDate()); };

// The Mes tab is hidden at this width (same breakpoint in eventos-hub.css) —
// the grid is too cramped — so phones always get Lista instead.
const PHONE = window.matchMedia('(max-width: 640px)');
// Lista is one column up to this width (eventos-hub.css), its mini calendar
// folded under the month name so the agenda comes first.
const FOLD = window.matchMedia('(max-width: 768px)');

// ─── State ──────────────────────────────────────────────────────────────────
let view      = 'list';
let category  = '';
let allEvents = [];
let loaded    = false;   // until the first fetch settles the views say "Cargando..."
let viewYear  = new Date().getFullYear();
let viewMonth = new Date().getMonth();
let miniYear  = viewYear;
let miniMonth = viewMonth;
let selectedDate = null;   // mini-calendar day filter for the Próximos list

const grid = new CalendarGrid({
  weekdaysEl: 'calWeekdays', daysEl: 'calDays', labelEl: 'calNavLabel',
  mode: 'public', onEventClick: ev => openModal(ev),
});

// ─── Data ─────────────────────────────────────────────────────────────────────
async function load() {
  const [cal, evt, reg] = await Promise.all([
    sb.from('calendar_events').select('id, title, date, time, location, description, category, cancelled').order('date'),
    sb.from('events').select('id, title, starts_at, location, description, image_url, tag').order('starts_at'),
    sb.from('special_events').select('id, title, slug, image_url, description, event_at, ends_at, location, registration_open').order('event_at'),
  ]);

  const regular = (cal.data || []).map(r => ({
    id: r.id, title: r.title, date: r.date, time: r.time || '', location: r.location || '',
    description: r.description || '', category: r.category || 'otro', cancelled: !!r.cancelled,
    image_url: '', _source: 'cal', url: null, signup: false,
  }));

  const special = (evt.data || []).filter(r => r.starts_at).map(r => {
    const d = new Date(r.starts_at);
    return {
      id: `evt-${r.id}`, title: r.title || 'Evento', date: ymd(d.getFullYear(), d.getMonth(), d.getDate()),
      time: `${(d.getHours() % 12) || 12}:${pad(d.getMinutes())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`,
      location: r.location || '', description: r.description || '', category: 'especial', cancelled: false,
      image_url: r.image_url || '', _source: 'evt',
      url: `/eventos/evento.html?id=${encodeURIComponent(r.id)}`, signup: false,
    };
  });

  const registration = (reg.data || []).filter(r => r.event_at).map(r => {
    const d = new Date(r.event_at);
    return {
      id: `reg-${r.id}`, title: r.title || 'Evento', date: ymd(d.getFullYear(), d.getMonth(), d.getDate()),
      time: `${(d.getHours() % 12) || 12}:${pad(d.getMinutes())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`,
      location: r.location || '', description: r.description || '', category: 'registro', cancelled: false,
      image_url: r.image_url || '', _source: 'reg',
      // `registration_open` is the whole gate — same as the public page and the
      // server-side INSERT policy (20260716_event_lifecycle.sql).
      url: `/eventos/evento-especial.html?e=${encodeURIComponent(r.slug)}`,
      signup: isRegistrationOpen(r),
      _row: r,   // phase is derived at render time — a tab left open overnight must not freeze it
    };
  });

  // Exclude the routine recurring services (Sunday service, Bible study, prayer
  // service) — they're predictable weekly rhythm, not "events", and listing them
  // just buries the special ones.
  const HIDE = new Set(['servicio', 'estudio', 'oracion']);
  allEvents = [...regular, ...special, ...registration]
    .filter(e => !HIDE.has(e.category))
    .sort((a, b) => (a.date > b.date ? 1 : -1));
  buildCategoryOptions();
}

function buildCategoryOptions() {
  const sel = $('evhubCategory');
  if (!sel) return;
  const present = [...new Set(allEvents.map(e => e.category))];
  const order = Object.keys(CATS).filter(k => present.includes(k));
  sel.innerHTML = `<option value="">Todas las categorías</option>` +
    order.map(k => `<option value="${k}">${esc(CATS[k])}</option>`).join('');
  sel.value = category;
}

// ─── Filtering ────────────────────────────────────────────────────────────────
const filtered    = () => category ? allEvents.filter(e => e.category === category) : allEvents;
const upcoming     = (list) => { const t = todayYMD(); return list.filter(e => e.date >= t); };

// ─── Render dispatch ───────────────────────────────────────────────────────────
function render() {
  ['list', 'month', 'gallery'].forEach(v => { const p = $(`evhub-${v}`); if (p) p.hidden = v !== view; });
  document.querySelectorAll('.evhub__view').forEach(b => {
    b.classList.toggle('active', b.dataset.view === view);
    b.setAttribute('aria-selected', String(b.dataset.view === view));
  });
  if (view === 'list')    renderList();
  if (view === 'month')   renderMonth();
  if (view === 'gallery') renderGallery();
}

// ─── List view ──────────────────────────────────────────────────────────────
function renderList() {
  renderMini();
  renderFeatured();
  renderUpcoming();
}

function renderMini() {
  $('evhubMiniLabel').textContent = `${MONTHS[miniMonth]} ${miniYear}`;
  const today  = todayYMD();
  const first  = new Date(miniYear, miniMonth, 1).getDay();
  const days   = new Date(miniYear, miniMonth + 1, 0).getDate();
  const byDate = new Map();
  upcoming(filtered()).forEach(e => { if (!byDate.has(e.date)) byDate.set(e.date, []); byDate.get(e.date).push(e); });

  // Lista is "Próximos": past days are inert and there's no paging back
  // before the current month.
  const now = new Date();
  $('evhubMiniPrev').disabled = miniYear * 12 + miniMonth <= now.getFullYear() * 12 + now.getMonth();

  let html = DAYS_S.map(d => `<span class="evhub-mini__wd" aria-hidden="true">${d}</span>`).join('');
  for (let i = 0; i < first; i++) html += `<span class="evhub-mini__cell evhub-mini__cell--empty"></span>`;
  for (let d = 1; d <= days; d++) {
    const ds = ymd(miniYear, miniMonth, d);
    const has = byDate.has(ds);
    const past = ds < today;
    const cls = ['evhub-mini__cell',
      ds === today ? 'is-today' : '',
      past ? 'is-past' : '',
      ds === selectedDate ? 'is-selected' : '',
      has ? 'has-events' : ''].filter(Boolean).join(' ');
    html += `<button type="button" class="${cls}" data-date="${ds}" aria-pressed="${ds === selectedDate}"${ds === today ? ' aria-current="date"' : ''}${past ? ' disabled' : ''}>${d}${has ? '<span class="evhub-mini__dot" aria-hidden="true"></span><span class="sr-only">, con eventos</span>' : ''}</button>`;
  }
  $('evhubMiniGrid').innerHTML = html;
}

function renderFeatured() {
  const host = $('evhubFeatured');
  // Destacado = only the truly special, sign-up events (registration events like
  // EVB). The monthly scheduled "special" events (Caballeros, Damas, Vigilia… in
  // the events table) are predictable rhythm — they stay in the list below, not
  // here. Registration events are their own thing, so they're the right tag.
  // Still worth attending: upcoming or under way. A multi-day event stays here
  // while it runs — its start date is behind us, but it isn't over.
  const feat = filtered()
    .filter(e => e._source === 'reg' && ['upcoming', 'running'].includes(eventPhase(e._row)))
    .slice(0, 3);
  if (!feat.length) { host.innerHTML = ''; return; }
  // A compact card: the flyer small beside its words, never a banner.
  host.innerHTML = `<h2 class="evhub-feat__h">Destacado</h2>` + feat.map(e => `
    <a class="evhub-feat" href="${e.url || '#'}">
      ${e.image_url ? `<img class="evhub-feat__img" src="${esc(e.image_url)}" alt="" loading="lazy" decoding="async" width="240" height="200">`
                    : `<span class="evhub-feat__img evhub-feat__img--ph" aria-hidden="true"><i class="fas fa-calendar-day"></i></span>`}
      <span class="evhub-feat__body">
        <span class="evhub-feat__title">${esc(e.title)}</span>
        <span class="evhub-feat__date">${esc(longDate(e.date))}</span>
        ${eventPhase(e._row) === 'running' ? `<span class="evhub-badge evhub-badge--live">${esc(PHASE_LABEL.running)}</span>` : ''}
        ${e.signup ? `<span class="evhub-badge evhub-badge--signup">Inscripciones disponibles</span>` : ''}
      </span>
    </a>`).join('');
}

function renderUpcoming() {
  const host = $('evhubUpcoming');
  if (!loaded) return;   // the page's own "Cargando..." stays until the data is in

  // A specific day is picked in the mini-calendar → show only that day's events.
  if (selectedDate) {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const label = `${DAYS_L[new Date(y, m - 1, d).getDay()]}, ${d} de ${MONTHS[m - 1].toLowerCase()}`;
    const day = filtered().filter(e => e.date === selectedDate);
    let html = `<div class="evhub-up__selbar"><span>${esc(label)}</span>
      <button type="button" id="evhubClearDay" class="evhub-up__clear">Ver todos</button></div>`;
    html += day.length ? agendaHtml(day) : `<p class="evhub__empty">Nada programado para este día.</p>`;
    host.innerHTML = html;
    $('evhubClearDay')?.addEventListener('click', () => { selectedDate = null; renderMini(); renderUpcoming(); });
    wireRows(host);
    return;
  }

  // Only the month currently shown in the mini-calendar, from today on.
  const monthStart = ymd(miniYear, miniMonth, 1);
  const monthEnd   = ymd(miniYear, miniMonth, new Date(miniYear, miniMonth + 1, 0).getDate());
  const list = upcoming(filtered())
    .filter(e => e.date >= monthStart && e.date <= monthEnd)
    .sort((a, b) => (a.date > b.date ? 1 : -1));
  if (!list.length) { host.innerHTML = `<p class="evhub__empty">No hay eventos próximos este mes.</p>`; return; }

  host.innerHTML = agendaHtml(list);
  wireRows(host);
}

// One row per event, the date in a tile. A second event on the same day keeps
// the tile's place but leaves it blank, so the day reads once.
function agendaHtml(list) {
  return `<ul class="evhub-agenda" role="list">${
    list.map((e, i) => rowHtml(e, i > 0 && list[i - 1].date === e.date)).join('')
  }</ul>`;
}

function rowHtml(e, sameDay) {
  const tag   = e.url ? 'a' : 'button';
  const attrs = e.url ? `href="${e.url}"` : `type="button" data-id="${esc(e.id)}"`;
  const [y, m, d] = e.date.split('-').map(Number);
  const place = e.location && !AT_CHURCH.test(e.location) ? e.location.split(',')[0] : '';
  return `
    <li class="event evhub-up${sameDay ? ' evhub-up--same-day' : ''}">
      <${tag} class="event__linkwrap evhub-up__item${e.cancelled ? ' is-cancelled' : ''}" ${attrs}>
        <span class="event__date" aria-hidden="true"><span class="event__day">${d}</span><span class="event__month">${MONTHS_S[m - 1]}</span></span>
        <span class="event__body">
          <span class="event__title">${esc(e.title)}</span>
          <span class="event__when"><span class="evhub-dot cat--${esc(e.category)}" aria-hidden="true"></span>${DAYS_L[new Date(y, m - 1, d).getDay()]}<span class="sr-only"> ${d} de ${MONTHS[m - 1].toLowerCase()}</span>${e.time ? `, ${esc(e.time)}` : ''}</span>
          ${place ? `<span class="event__place">${esc(place)}</span>` : ''}
          ${e.cancelled ? `<span class="evhub-up__cx">Cancelado</span>` : ''}
          ${e.signup ? `<span class="evhub-badge evhub-badge--signup">Inscripciones disponibles</span>` : ''}
        </span>
        ${e.image_url ? `<span class="event__thumb"><img src="${esc(e.image_url)}" alt="" loading="lazy" decoding="async" width="96" height="96"></span>` : ''}
      </${tag}>
    </li>`;
}

function wireRows(host) {
  host.querySelectorAll('button[data-id]').forEach(b => b.addEventListener('click', () => {
    const ev = allEvents.find(x => x.id === b.dataset.id);
    if (ev) openModal(ev);
  }));
}

// ─── Month view ─────────────────────────────────────────────────────────────
function renderMonth() {
  $('calNavLabel') && grid.render(viewYear, viewMonth, filtered());
}

// ─── Gallery view ───────────────────────────────────────────────────────────
function renderGallery() {
  const host = $('evhubGallery');
  if (!loaded) { host.innerHTML = `<p class="evhub__empty">Cargando...</p>`; return; }
  const list = upcoming(filtered());
  if (!list.length) { host.innerHTML = `<p class="evhub__empty">No hay eventos próximos.</p>`; return; }
  host.innerHTML = list.map(e => `
    <a class="evhub-card" ${e.url ? `href="${e.url}"` : `href="#" data-id="${esc(e.id)}"`}>
      <span class="evhub-card__media">
        ${e.image_url ? `<img src="${esc(e.image_url)}" alt="" loading="lazy" decoding="async" width="240" height="200">`
                      : `<span class="evhub-card__ph" aria-hidden="true"><i class="fas fa-calendar-day"></i></span>`}
      </span>
      <span class="evhub-card__title">${esc(e.title)}</span>
      <span class="evhub-card__date"><span class="evhub-dot cat--${esc(e.category)}" aria-hidden="true"></span>${esc(cardDate(e.date))}</span>
      ${e.signup ? `<span class="evhub-badge evhub-badge--signup">Inscripciones disponibles</span>` : ''}
    </a>`).join('');
  host.querySelectorAll('a[data-id]').forEach(a => a.addEventListener('click', (ev) => {
    ev.preventDefault();
    const e = allEvents.find(x => x.id === a.dataset.id);
    if (e) openModal(e);
  }));
}

// ─── Modal (regular events only) ────────────────────────────────────────────
function openModal(ev) {
  const c = $('evhubModalContent');
  if (!c) return;
  c.innerHTML = `
    ${ev.cancelled ? `<div class="evhub-modal__cx">Este evento ha sido cancelado</div>` : ''}
    <h2 class="evhub-modal__title" id="evhubModalTitle">${esc(ev.title)}</h2>
    <div class="evhub-modal__rows">
      <div><i class="fas fa-calendar" aria-hidden="true"></i> ${esc(longDate(ev.date))}</div>
      ${ev.time ? `<div><i class="fas fa-clock" aria-hidden="true"></i> ${esc(ev.time)}</div>` : ''}
      ${ev.location ? `<div><i class="fas fa-location-dot" aria-hidden="true"></i> ${esc(ev.location)}</div>` : ''}
    </div>
    ${ev.description && !htmlIsEmpty(ev.description) ? `<div class="evhub-modal__desc rich-content">${renderRichText(ev.description)}</div>` : ''}`;
  $('evhubModalBackdrop').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal() { $('evhubModalBackdrop')?.classList.remove('open'); document.body.style.overflow = ''; }

// ─── Helpers ────────────────────────────────────────────────────────────────
function longDate(ds) {
  const [y, m, d] = ds.split('-').map(Number);
  return `${DAYS_L[new Date(y, m - 1, d).getDay()]}, ${d} de ${MONTHS[m - 1].toLowerCase()} de ${y}`;
}

// The gallery's short date, one line under a small flyer ("Vie, 18 dic"),
// with the year only when it isn't this one.
function cardDate(ds) {
  const [y, m, d] = ds.split('-').map(Number);
  const yr = y !== new Date().getFullYear() ? ` ${y}` : '';
  return `${DAYS_S[new Date(y, m - 1, d).getDay()]}, ${d} ${MONTHS_S[m - 1]}${yr}`;
}

// Mes on a phone (a ?view=month link — /calendario/ redirects there — or a
// rotation to portrait) → Lista, and drop ?view=month from the address so the
// link a phone visitor shares opens Lista too. Returns whether it switched.
function leaveMonthOnPhone() {
  if (view !== 'month' || !PHONE.matches) return false;
  view = 'list';
  const url = new URL(location.href);
  if (url.searchParams.has('view')) {
    url.searchParams.delete('view');
    history.replaceState(history.state, '', url);
  }
  return true;
}

// The mini calendar folds under its month name in one column, so the agenda
// comes first; wider screens show it open beside the agenda. The button
// toggles it.
function setMiniOpen(open) {
  const btn = $('evhubMiniToggle');
  if (!btn) return;
  btn.setAttribute('aria-expanded', String(open));
  const mini = btn.closest('.evhub__mini');
  if (mini) mini.dataset.open = String(open);
}

// ─── Boot ───────────────────────────────────────────────────────────────────
function init() {
  if (init._done) return; init._done = true;

  // Deep-link a starting view, e.g. /eventos?view=month (used by the nav's
  // "Calendario" entry now that the calendar is folded in here).
  const urlView = new URLSearchParams(location.search).get('view');
  if (['list', 'month', 'gallery'].includes(urlView)) view = urlView;
  leaveMonthOnPhone();
  PHONE.addEventListener('change', () => { if (leaveMonthOnPhone()) render(); });

  setMiniOpen(!FOLD.matches);
  FOLD.addEventListener('change', () => setMiniOpen(!FOLD.matches));
  $('evhubMiniToggle')?.addEventListener('click', (e) =>
    setMiniOpen(e.currentTarget.getAttribute('aria-expanded') !== 'true'));

  document.querySelectorAll('.evhub__view').forEach(b =>
    b.addEventListener('click', () => { view = b.dataset.view; render(); }));
  $('evhubCategory')?.addEventListener('change', (e) => { category = e.target.value; render(); });

  $('evhubMiniPrev')?.addEventListener('click', () => { if (--miniMonth < 0) { miniMonth = 11; miniYear--; } selectedDate = null; renderMini(); renderUpcoming(); });
  $('evhubMiniNext')?.addEventListener('click', () => { if (++miniMonth > 11) { miniMonth = 0; miniYear++; } selectedDate = null; renderMini(); renderUpcoming(); });
  $('evhubMiniGrid')?.addEventListener('click', (e) => {
    const cell = e.target.closest('.evhub-mini__cell[data-date]:not(:disabled)');
    if (!cell) return;
    selectedDate = (selectedDate === cell.dataset.date) ? null : cell.dataset.date;  // toggle
    renderMini(); renderUpcoming();
  });
  $('calPrev')?.addEventListener('click', () => { if (--viewMonth < 0) { viewMonth = 11; viewYear--; } renderMonth(); });
  $('calNext')?.addEventListener('click', () => { if (++viewMonth > 11) { viewMonth = 0; viewYear++; } renderMonth(); });

  $('evhubModalClose')?.addEventListener('click', closeModal);
  $('evhubModalBackdrop')?.addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  render();   // empty shell first (instant)
  load().then(() => { loaded = true; render(); }).catch(err => {
    loaded = true;
    console.warn('[events-hub] load failed:', err);
    const msg = `<p class="evhub__empty">No pudimos cargar los eventos. Intenta más tarde.</p>`;
    const u = $('evhubUpcoming'); if (u) u.innerHTML = msg;
    const g = $('evhubGallery'); if (g && view === 'gallery') g.innerHTML = msg;
  });
}

document.addEventListener('includes:ready', init);
if (document.documentElement.classList.contains('ready')) init();
