/* ============================================================================
 * /js/pages/holiday/events.js — «Celebra con nosotros» on the holiday pages
 * ----------------------------------------------------------------------------
 * Lists the events that fall in the holiday's current-or-next promotion
 * window (js/lib/seasons.js nextWindow), from today on, as the site's compact
 * agenda rows (css/sections/events.css: the date as type, the title, when, the
 * place only when it is not the church, a small flyer). Loading, empty and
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
// Events at the church don't repeat its address on every row.
const AT_CHURCH = /2601\s+clays\s+mill/i;
const fmtDay = new Intl.DateTimeFormat('es-US', { timeZone: TZ, day: 'numeric' });
const fmtMonth = new Intl.DateTimeFormat('es-US', { timeZone: TZ, month: 'short' });
const fmtDate = new Intl.DateTimeFormat('es-US', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = new Intl.DateTimeFormat('es-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });

// A no-break space keeps «7:00 PM» on one line.
const time = (d) => fmtTime.format(d).replace(/\s*a\.\s*m\./i, ' AM').replace(/\s*p\.\s*m\./i, ' PM');
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const safeImage = (url) => (/^https:\/\//i.test(url) ? url : '');

function hrefFor(ev) {
  return ev.kind === 'special' ? eventUrl(ev.row) : `/eventos/evento.html?id=${encodeURIComponent(ev.id)}`;
}

function itemHtml(ev) {
  const img = safeImage(ev.imageUrl);
  const place = ev.location && !AT_CHURCH.test(ev.location) ? ev.location : '';
  return html`<article class="event" role="listitem">
    <a class="event__linkwrap" href="${hrefFor(ev)}">
      <span class="event__date" aria-hidden="true"><span class="event__day">${fmtDay.format(ev.startsAt)}</span><span class="event__month">${fmtMonth.format(ev.startsAt).replace('.', '')}</span></span>
      <div class="event__body">
        <h3 class="event__title">${ev.title}</h3>
        <span class="event__when">${capital(fmtDate.format(ev.startsAt))}, ${time(ev.startsAt)}</span>
        ${place ? html`<span class="event__place">${place}</span>` : ''}
      </div>
      ${img ? html`<span class="event__thumb"><img src="${img}" alt="" width="96" height="96" loading="lazy" decoding="async"></span>` : ''}
    </a>
  </article>`;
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
  render(container, html`<div class="events__grid hol-events__list" role="list">${data.map(itemHtml)}</div>`);
}
