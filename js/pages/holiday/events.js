/* ============================================================================
 * /js/pages/holiday/events.js — «Celebra con nosotros» on the holiday pages
 * ----------------------------------------------------------------------------
 * Lists the events that fall in the holiday's current-or-next promotion
 * window (js/lib/seasons.js nextWindow), from today on. Loading, empty and
 * error states; the empty state invites people to Sunday service.
 *
 * Usage:
 *   import { mountSeasonEvents } from './events.js';
 *   mountSeasonEvents(document.getElementById('holidayEvents'), 'navidad');
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { loadingHtml, emptyHtml, errorHtml } from '/js/components/states.js';
import { nextWindow, isoYmd, cmpYmd } from '/js/lib/seasons.js';
import { getSeason } from '/js/app/season-ui.js';
import { fetchSeasonEvents } from '/js/lib/season-events.js';
import { eventUrl } from '/js/lib/special-events.js';

const TZ = 'America/New_York';
const fmtDay = new Intl.DateTimeFormat('es-US', { timeZone: TZ, day: 'numeric' });
const fmtMonth = new Intl.DateTimeFormat('es-US', { timeZone: TZ, month: 'short' });
const fmtDate = new Intl.DateTimeFormat('es-US', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = new Intl.DateTimeFormat('es-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });

const time = (d) => fmtTime.format(d).replace(/\s*a\.\s*m\./i, ' AM').replace(/\s*p\.\s*m\./i, ' PM');
const safeImage = (url) => (/^https:\/\//i.test(url) ? url : '');

function hrefFor(ev) {
  return ev.kind === 'special' ? eventUrl(ev.row) : `/eventos/evento.html?id=${encodeURIComponent(ev.id)}`;
}

function itemHtml(ev) {
  const img = safeImage(ev.imageUrl);
  return html`<li>
    <a class="hol-events__item" href="${hrefFor(ev)}">
      <span class="hol-events__date" aria-hidden="true">
        <span class="hol-events__day">${fmtDay.format(ev.startsAt)}</span>
        <span class="hol-events__month">${fmtMonth.format(ev.startsAt).replace('.', '')}</span>
      </span>
      <span class="hol-events__main">
        <span class="hol-events__title">${ev.title}</span>
        <span class="hol-events__when">${fmtDate.format(ev.startsAt)}, <span class="hol-events__time">${time(ev.startsAt)}</span></span>
        ${ev.location ? html`<span class="hol-events__where">${ev.location}</span>` : ''}
      </span>
      ${img ? html`<img class="hol-events__img" src="${img}" alt="" width="112" height="112" loading="lazy" decoding="async">` : ''}
    </a>
  </li>`;
}

export async function mountSeasonEvents(container, key) {
  if (!container) return;
  const today = getSeason().today;
  const win = nextWindow(key, today);
  if (!win) return;
  const start = cmpYmd(today, win.start) > 0 ? today : win.start;

  render(container, loadingHtml('Cargando actividades...'));
  const { data, error } = await fetchSeasonEvents({ start: isoYmd(start), end: isoYmd(win.end) });

  if (error) {
    render(container, errorHtml(html`No pudimos cargar las actividades de la temporada. Vuelve a intentarlo más tarde o consulta el <a href="/eventos/">calendario de eventos</a>.`));
    return;
  }
  if (!data.length) {
    render(container, emptyHtml('fa-calendar-check', html`Todavía no hay actividades especiales publicadas para esta temporada. Mientras tanto, te esperamos el domingo a las 2:00 PM. <a href="/visitanos/">Planea tu visita</a>`));
    return;
  }
  render(container, html`<ol class="hol-events__list">${data.map(itemHtml)}</ol>`);
}
