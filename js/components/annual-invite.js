/* ============================================================================
 * /js/components/annual-invite.js — the invitation to this year's celebration (D-043)
 * ----------------------------------------------------------------------------
 * The church celebrates the same moments every year (Navidad, Acción de
 * Gracias, the anniversary, the Día de las Madres, del Padre, del Niño, the
 * Resurrección). When one of them is on the events calendar within the next
 * 30 days, this fills its host with a personal invitation: the flyer, when and
 * where, and a question — «¿Nos acompañas?». "Ahí estaré" offers the calendar
 * (Google or an .ics file) and sharing with family; "Esta vez no puedo" answers
 * kindly. The answer is remembered on this device only; nothing is sent.
 * No upcoming celebration, no data or no Supabase: the host stays hidden.
 *
 *   <section id="invitacion" class="invite" data-invite hidden aria-labelledby="inviteTitle"></section>
 *   <script type="module" src="/js/components/annual-invite.js"></script>
 * Styles: css/components/invite.css
 *
 * Usage: include the host and the script; no exports.
 * ========================================================================== */
import { sb } from '/js/lib/supabase.js';
import { html, raw } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { seasonGlyph } from '/js/app/season-ui.js';
import { ADDRESS_LINE } from '/js/lib/church.js';

const TZ = 'America/New_York';
const WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;
const SITE = 'https://www.irdlex.org';
const ANSWER_KEY = (id) => `ird.invite.${id}`;

// The yearly celebrations, matched by the event's title (accents optional).
const CELEBRATIONS = [
  { match: /navide|navidad|noche\s*buena/i, glyph: 'star', line: 'Celebramos que Jesús vino a estar con nosotros. Trae a toda tu familia.' },
  { match: /acci[oó]n de gracias/i, glyph: 'wheat', line: 'Damos gracias a Dios juntos, alrededor de la misma mesa.' },
  { match: /aniversario/i, glyph: 'heart', line: 'Celebramos la fidelidad de Dios con toda la familia de la iglesia.' },
  { match: /d[ií]a de (las )?madres/i, glyph: 'heart', line: 'Honramos a las madres de nuestra familia. Ven a celebrar con ellas.' },
  { match: /d[ií]a del padre/i, glyph: 'shield', line: 'Honramos a los padres de nuestra familia. Ven a celebrar con ellos.' },
  { match: /d[ií]a del ni[ñn]o/i, glyph: 'sprout', line: 'Un día para los más pequeños: juegos, alegría y la Palabra.' },
  { match: /resurrecci[oó]n|pascua/i, glyph: 'sunrise', line: '¡Cristo vive! Celebramos juntos su resurrección.' },
];

const dateFmt = new Intl.DateTimeFormat('es', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function relativeDay(start) {
  const days = Math.round((Date.parse(dayKey.format(start)) - Date.parse(dayKey.format(new Date()))) / DAY_MS);
  if (days <= 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  return `En ${days} días`;
}

function remembered(id) {
  try { return localStorage.getItem(ANSWER_KEY(id)); } catch { return null; }
}

function remember(id, answer) {
  try {
    if (answer) localStorage.setItem(ANSWER_KEY(id), answer);
    else localStorage.removeItem(ANSWER_KEY(id));
  } catch { /* private mode: the answer just isn't kept */ }
}

// RFC 5545 text and UTC stamps.
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function calendarLinks(ev) {
  const end = new Date(ev.start.getTime() + 2 * 3_600_000);
  const url = `${SITE}/eventos/evento.html?id=${encodeURIComponent(ev.id)}`;
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: ev.title, dates: `${icsStamp(ev.start)}/${icsStamp(end)}`, location: ev.place, details: url,
  })}`;
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Iglesia Restauracion Divina//irdlex.org//ES', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${ev.id}@irdlex.org`, `DTSTAMP:${icsStamp(new Date())}`,
    `DTSTART:${icsStamp(ev.start)}`, `DTEND:${icsStamp(end)}`,
    `SUMMARY:${icsText(ev.title)}`, `LOCATION:${icsText(ev.place)}`, `URL:${url}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return { google, ics, url };
}

async function nextCelebration() {
  if (!sb) return null;
  const now = new Date();
  const until = new Date(now.getTime() + WINDOW_DAYS * DAY_MS);
  const { data, error } = await sb.from('events')
    .select('id, title, starts_at, location, image_url')
    .gte('starts_at', now.toISOString())
    .lte('starts_at', until.toISOString())
    .order('starts_at', { ascending: true })
    .limit(40);
  if (error) { console.warn('[invite] events:', error.message); return null; }
  for (const row of data ?? []) {
    const kind = CELEBRATIONS.find((c) => c.match.test(row.title || ''));
    if (!kind || !row.starts_at) continue;
    return {
      id: row.id, title: row.title, kind,
      start: new Date(row.starts_at),
      place: row.location || ADDRESS_LINE,
      image: row.image_url || '',
    };
  }
  return null;
}

function answerView(ev, answer, links) {
  if (answer === 'yes') {
    return html`
      <p class="invite__reply" tabindex="-1">¡Qué alegría! Te esperamos.</p>
      <div class="invite__actions">
        <a class="ird-btn ird-btn--primary" href="${links.google}" target="_blank" rel="noopener">Agregar a Google Calendar<span class="sr-only"> (se abre en una pestaña nueva)</span></a>
        <a class="ird-btn ird-btn--ghost-light" href="${links.icsHref}" download="${links.icsName}">Descargar para mi calendario</a>
        <button type="button" class="ird-btn ird-btn--ghost-light" data-invite-share>Compartir con mi familia</button>
      </div>
      <p class="invite__small"><a href="/eventos/evento.html?id=${encodeURIComponent(ev.id)}">Ver detalles</a> <span class="invite__status" data-invite-status aria-live="polite"></span> <button type="button" class="invite__change" data-invite-answer="">Cambiar mi respuesta</button></p>`;
  }
  if (answer === 'no') {
    return html`
      <p class="invite__reply" tabindex="-1">Te vamos a extrañar.</p>
      <p class="invite__line">Cada domingo a las 2:00 PM hay un lugar para ti en esta familia.</p>
      <p class="invite__small"><a href="/eventos/">Ver otros eventos</a> <button type="button" class="invite__change" data-invite-answer="">Cambiar mi respuesta</button></p>`;
  }
  return html`
    <p class="invite__ask">¿Nos acompañas?</p>
    <div class="invite__actions">
      <button type="button" class="ird-btn ird-btn--primary" data-invite-answer="yes">¡Ahí estaré!</button>
      <button type="button" class="ird-btn ird-btn--ghost-light" data-invite-answer="no">Esta vez no puedo</button>
    </div>`;
}

function mount(host, ev) {
  const ics = calendarLinks(ev);
  const links = {
    google: ics.google,
    icsHref: URL.createObjectURL(new Blob([ics.ics], { type: 'text/calendar;charset=utf-8' })),
    icsName: `${ev.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`,
  };
  const when = `${cap(dateFmt.format(ev.start))}, ${timeFmt.format(ev.start).replace(' ', '\u00a0')}`;

  const draw = (focus) => {
    const answer = remembered(ev.id);
    render(host, html`
      <div class="invite__inner container">
        <figure class="invite__flyer">
          ${ev.image ? html`<img src="${ev.image}" alt="" loading="lazy" decoding="async" width="560" height="560">` : raw(seasonGlyph(ev.kind.glyph))}
        </figure>
        <div class="invite__body">
          <p class="invite__kicker">${raw(seasonGlyph(ev.kind.glyph))}<span>Estás invitado</span></p>
          <h2 class="invite__title" id="inviteTitle">${ev.title}</h2>
          <p class="invite__line">${ev.kind.line}</p>
          <dl class="invite__when">
            <div><dt>Cuándo</dt><dd>${when} <span class="invite__soon">${relativeDay(ev.start)}</span></dd></div>
            <div><dt>Dónde</dt><dd>${ev.place}</dd></div>
          </dl>
          <div class="invite__answer">${answerView(ev, answer, links)}</div>
        </div>
      </div>`);
    if (focus) host.querySelector('.invite__reply, .invite__ask')?.focus?.();
  };

  host.addEventListener('click', async (e) => {
    const pick = e.target.closest('[data-invite-answer]');
    if (pick) {
      remember(ev.id, pick.dataset.inviteAnswer || null);
      draw(true);
      return;
    }
    if (e.target.closest('[data-invite-share]')) {
      const status = host.querySelector('[data-invite-status]');
      const data = { title: ev.title, text: `${ev.title}: ${when}. ¡Acompáñanos!`, url: ics.url };
      try {
        if (navigator.share) await navigator.share(data);
        else { await navigator.clipboard.writeText(`${data.text} ${data.url}`); if (status) status.textContent = 'Enlace copiado'; }
      } catch { /* the visitor closed the share sheet */ }
    }
  });

  draw(false);
  host.hidden = false;
}

async function init() {
  const host = document.querySelector('[data-invite]');
  if (!host) return;
  try {
    const ev = await nextCelebration();
    if (ev) mount(host, ev);
  } catch (err) {
    console.warn('[invite]', err?.message || err);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
