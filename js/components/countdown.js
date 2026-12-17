/* ============================================================================
 * /js/components/countdown.js — the live countdown to the next service (D-044)
 * ----------------------------------------------------------------------------
 * Counts down, in church time (America/New_York, daylight saving included —
 * the math lives in js/lib/service-clock.js), to the next start of a weekly
 * service, and says so while it is happening.
 * The host's static text is the no-JS fallback; this replaces it with the
 * next date, the clock and «la veta» filling as the day approaches (the week
 * since the last service ended). Ticks once a second while the tab is visible.
 *
 *   <div class="countdown" data-countdown data-dow="0" data-start="14:00"
 *        data-end="16:00" data-name="servicio de adoración"
 *        data-live="https://www.youtube.com/@…/live">
 *     <p class="countdown__when">Domingos a las 2:00 PM</p>
 *   </div>
 * data-dow: 0 = domingo … 6 = sábado. data-live is optional (a link while live).
 * Styles: css/components/countdown.css (.countdown--compact, .countdown--night).
 *
 * Usage: loaded by /js/app/chrome.js — mounts every [data-countdown]; no exports.
 * ========================================================================== */
import { esc } from '/js/utils/escape.js';
import { DAY_MS, occurrence, serviceLabel, time12 } from '/js/lib/service-clock.js';

const unit = (n, one, many) => `<span class="countdown__unit"><span class="countdown__num">${String(n).padStart(2, '0')}</span><span class="countdown__label">${n === 1 ? one : many}</span></span>`;

function spoken(d, h, m) {
  const part = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : '');
  const list = [part(d, 'día', 'días'), part(h, 'hora', 'horas'), part(m, 'minuto', 'minutos')].filter(Boolean);
  if (!list.length) return 'Falta menos de un minuto';
  const last = list.pop();
  return `Faltan ${list.length ? `${list.join(', ')} y ${last}` : last}`;
}

// A stretch of the mark's horizon, drawn as the week fills toward the service.
const WEEK_LINE = '<svg class="countdown__week" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="countdown__track" d="M1 7.5C40 3 70 3 105 6.5S175 10.5 210 6.5 270 2.5 299 5.5"/><path class="countdown__fill" pathLength="1" d="M1 7.5C40 3 70 3 105 6.5S175 10.5 210 6.5 270 2.5 299 5.5"/></svg>';

function mount(host) {
  const cfg = {
    dow: Number(host.dataset.dow ?? 0),
    start: host.dataset.start || '14:00',
    end: host.dataset.end || '16:00',
    name: host.dataset.name || 'servicio',
    live: host.dataset.live || '',
  };
  if (!(cfg.dow >= 0 && cfg.dow <= 6)) return;

  host.innerHTML = `
    <p class="countdown__when"></p>
    <div class="countdown__clock" aria-hidden="true"></div>
    ${WEEK_LINE}
    <p class="countdown__now" hidden></p>
    <p class="countdown__sr sr-only"></p>`;
  const when = host.querySelector('.countdown__when');
  const clock = host.querySelector('.countdown__clock');
  const now = host.querySelector('.countdown__now');
  const sr = host.querySelector('.countdown__sr');
  const fill = host.querySelector('.countdown__fill');
  let lastMinute = -1;
  let timer = 0;

  const tick = () => {
    const t = Date.now();
    const o = occurrence(cfg, t);
    if (!o) return;
    const live = t >= o.start;
    host.classList.toggle('is-live', live);
    clock.hidden = live;
    now.hidden = !live;

    if (live) {
      when.textContent = 'Estamos reunidos ahora';
      const link = cfg.live
        ? ` <a href="${esc(cfg.live)}" target="_blank" rel="noopener">Míralo en vivo<span class="sr-only"> (se abre en una pestaña nueva)</span></a>`
        : '';
      const text = `El ${esc(cfg.name)} termina a las ${time12(cfg.end)}.${link}`;
      if (now.dataset.text !== text) { now.innerHTML = text; now.dataset.text = text; }
      fill.style.strokeDashoffset = '0';
      sr.textContent = '';
    } else {
      when.textContent = serviceLabel(o, cfg);
      const left = Math.max(0, o.start - t);
      const d = Math.floor(left / DAY_MS);
      const h = Math.floor(left / 3_600_000) % 24;
      const m = Math.floor(left / 60_000) % 60;
      const s = Math.floor(left / 1000) % 60;
      clock.innerHTML = unit(d, 'día', 'días') + unit(h, 'hora', 'horas') + unit(m, 'min', 'min') + unit(s, 'seg', 'seg');
      const since = o.end - 7 * DAY_MS;
      const progress = Math.min(1, Math.max(0, (t - since) / (o.start - since)));
      fill.style.strokeDashoffset = String(1 - progress);
      if (m !== lastMinute) {
        lastMinute = m;
        sr.textContent = `${spoken(d, h, m)} para el ${cfg.name}: ${serviceLabel(o, cfg).toLowerCase()}.`;
      }
    }
  };

  const loop = () => {
    clearTimeout(timer);
    if (document.visibilityState !== 'visible') return;
    tick();
    timer = setTimeout(loop, 1000 - (Date.now() % 1000) + 5);
  };

  host.classList.add('is-ready');
  document.addEventListener('visibilitychange', loop);
  loop();
}

function init() {
  document.querySelectorAll('[data-countdown]').forEach(mount);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
