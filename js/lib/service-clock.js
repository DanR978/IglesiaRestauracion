/* ============================================================================
 * /js/lib/service-clock.js — when the next service is, in church time (D-042)
 * ----------------------------------------------------------------------------
 * Pure date math for the weekly rhythm, in America/New_York with daylight
 * saving handled by Intl (no DOM, no imports), so the countdown component and
 * its tests share one source. A service is { dow, start, end } with
 * dow 0 = domingo and "HH:MM" 24-hour church-time strings.
 *
 * Usage:
 *   import { occurrence, serviceLabel, time12 } from '/js/lib/service-clock.js';
 *   const o = occurrence({ dow: 0, start: '14:00', end: '16:00' }, Date.now());
 *   // → { start, end, y, m, d, k }  (instants in ms; k = days from today)
 *   serviceLabel(o, cfg)  // "Hoy a las 2:00 PM" | "Mañana a las …" | "Domingo 20 de diciembre, 2:00 PM"
 * ========================================================================== */

export const CHURCH_TZ = 'America/New_York';
export const DAY_MS = 86_400_000;

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const _parts = new Intl.DateTimeFormat('en-US', {
  timeZone: CHURCH_TZ, hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
});

/** Wall-clock fields in church time for an instant. */
export function wall(ms) {
  const p = Object.fromEntries(_parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, s: +p.second };
}

/** The instant a church-time wall clock reads y-m-d hh:mm (daylight saving included). */
export function instant(y, m, d, hh, mm) {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess;
  for (let i = 0; i < 2; i++) {
    const w = wall(t);
    t += guess - Date.UTC(w.y, w.m - 1, w.d, w.h, w.min, w.s);
  }
  return t;
}

const hm = (s) => String(s).split(':').map(Number);

/** "19:00" → "7:00 PM". */
export function time12(hhmm) {
  const [h, m] = hm(hhmm);
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The current or next occurrence of a weekly service, as instants. */
export function occurrence(cfg, now) {
  const today = wall(now);
  const base = Date.UTC(today.y, today.m - 1, today.d);
  const [sh, sm] = hm(cfg.start);
  const [eh, em] = hm(cfg.end);
  for (let k = 0; k <= 7; k++) {
    const day = new Date(base + k * DAY_MS);
    if (day.getUTCDay() !== cfg.dow) continue;
    const y = day.getUTCFullYear(), m = day.getUTCMonth() + 1, d = day.getUTCDate();
    const end = instant(y, m, d, eh, em);
    if (now < end) return { start: instant(y, m, d, sh, sm), end, y, m, d, k };
  }
  return null;
}

/** How a person would say when the occurrence is, in Spanish. */
export function serviceLabel(o, cfg) {
  const time = time12(cfg.start);
  if (o.k === 0) return `Hoy a las ${time}`;
  if (o.k === 1) return `Mañana a las ${time}`;
  const day = WEEKDAYS[cfg.dow];
  return `${day[0].toUpperCase()}${day.slice(1)} ${o.d} de ${MONTHS[o.m - 1]}, ${time}`;
}
