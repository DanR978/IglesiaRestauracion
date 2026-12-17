/* ============================================================================
 * /js/lib/seasons.js — the church calendar engine (D-042)
 * ----------------------------------------------------------------------------
 * Resolves which season and holiday a date falls in, in CHURCH time
 * (America/New_York), so the site turns over at Lexington midnight whatever
 * the visitor's clock says. Pure: no DOM, no imports — port-neutral and
 * tested by tests/seasons.test.mjs.
 *
 * Dates are plain {y, m, d} objects; all arithmetic runs on UTC midnights,
 * so daylight-saving changes can never shift a day.
 *
 * Resolution: a holiday's CORE day beats another holiday's lead-up window;
 * otherwise PRECEDENCE decides. Seasons are astronomical fixed dates
 * (Mar 20 · Jun 21 · Sep 22 · Dec 21).
 *
 * Usage:
 *   import { churchToday, resolveSeason, promotion } from '/js/lib/seasons.js';
 *   const today = churchToday();
 *   resolveSeason(today)  // { season: 'invierno', holiday: 'adviento', key: 'adviento' }
 *   promotion(today)      // { key: 'navidad', href: '/navidad/', label: 'Navidad' } | null
 * ========================================================================== */

export const CHURCH_TZ = 'America/New_York';

export const PRECEDENCE = Object.freeze([
  'navidad', 'ano-nuevo', 'reyes', 'resurreccion', 'semana-santa',
  'pentecostes', 'dia-madres', 'dia-padre', 'accion-de-gracias', 'adviento',
]);

export const SEASON_KEYS = Object.freeze(['invierno', 'primavera', 'verano', 'otono']);

const DAY_MS = 86_400_000;

const toMs = (a) => Date.UTC(a.y, a.m - 1, a.d);
const fromMs = (ms) => {
  const t = new Date(ms);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};

export const ymd = (y, m, d) => ({ y, m, d });
export const addDays = (a, n) => fromMs(toMs(a) + n * DAY_MS);
export const cmpYmd = (a, b) => toMs(a) - toMs(b);
export const sameDay = (a, b) => cmpYmd(a, b) === 0;
export const weekday = (a) => new Date(toMs(a)).getUTCDay();
export const isoYmd = (a) => `${a.y}-${String(a.m).padStart(2, '0')}-${String(a.d).padStart(2, '0')}`;

export function parseYmd(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ''));
  if (!m) return null;
  const a = ymd(+m[1], +m[2], +m[3]);
  return isoYmd(fromMs(toMs(a))) === s ? a : null;
}

/** Wall-clock parts in church time. */
export function churchNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CHURCH_TZ, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(date);
  const n = (t) => Number(parts.find((p) => p.type === t)?.value);
  const today = ymd(n('year'), n('month'), n('day'));
  return { ...today, h: n('hour') % 24, min: n('minute'), dow: weekday(today) };
}

export function churchToday(date = new Date()) {
  const { y, m, d } = churchNow(date);
  return ymd(y, m, d);
}

/** Easter Sunday, anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(year, month, day);
}

/** The nth (1-based) given weekday of a month. dow: 0 = Sunday. */
export function nthWeekday(year, month, dow, n) {
  const first = ymd(year, month, 1);
  const offset = (dow - weekday(first) + 7) % 7;
  return addDays(first, offset + 7 * (n - 1));
}

/** First Sunday of Advent: the fourth Sunday before Christmas Day. */
export function adventSunday(year) {
  const christmas = ymd(year, 12, 25);
  const back = weekday(christmas) || 7;
  return addDays(christmas, -back - 21);
}

export function astronomicalSeason(a) {
  const md = a.m * 100 + a.d;
  if (md >= 1221 || md < 320) return 'invierno';
  if (md < 621) return 'primavera';
  if (md < 922) return 'verano';
  return 'otono';
}

/** Every holiday occurrence touching `year`, with its window and core days. */
export function holidayWindows(year) {
  const out = [];
  for (const y of [year - 1, year, year + 1]) {
    const easter = easterSunday(y);
    const mothers = nthWeekday(y, 5, 0, 2);
    const may10 = ymd(y, 5, 10);
    const fathers = nthWeekday(y, 6, 0, 3);
    const thanks = nthWeekday(y, 11, 4, 4);
    const advent = adventSunday(y);
    out.push(
      { key: 'ano-nuevo', start: ymd(y - 1, 12, 31), end: ymd(y, 1, 5), core: [ymd(y - 1, 12, 31), ymd(y, 1, 1)] },
      { key: 'reyes', start: ymd(y, 1, 6), end: ymd(y, 1, 6), core: [ymd(y, 1, 6)] },
      { key: 'semana-santa', start: addDays(easter, -7), end: addDays(easter, -1), core: [addDays(easter, -7), addDays(easter, -3), addDays(easter, -2)] },
      { key: 'resurreccion', start: easter, end: addDays(easter, 6), core: [easter] },
      { key: 'pentecostes', start: addDays(easter, 43), end: addDays(easter, 49), core: [addDays(easter, 49)] },
      {
        key: 'dia-madres',
        start: cmpYmd(addDays(mothers, -6), may10) < 0 ? addDays(mothers, -6) : may10,
        end: cmpYmd(mothers, may10) > 0 ? mothers : may10,
        core: [mothers, may10],
      },
      { key: 'dia-padre', start: addDays(fathers, -6), end: fathers, core: [fathers] },
      { key: 'accion-de-gracias', start: addDays(thanks, -3), end: addDays(thanks, 3), core: [thanks] },
      { key: 'adviento', start: advent, end: ymd(y, 12, 23), core: [] },
      { key: 'navidad', start: ymd(y, 12, 24), end: ymd(y, 12, 30), core: [ymd(y, 12, 24), ymd(y, 12, 25)] },
    );
  }
  return out;
}

const inRange = (a, start, end) => cmpYmd(a, start) >= 0 && cmpYmd(a, end) <= 0;
const byPrecedence = (x, y) => PRECEDENCE.indexOf(x.key) - PRECEDENCE.indexOf(y.key);

export function resolveHoliday(a) {
  const hits = holidayWindows(a.y).filter((w) => inRange(a, w.start, w.end));
  if (!hits.length) return null;
  const core = hits.filter((w) => w.core.some((c) => sameDay(c, a)));
  return (core.length ? core : hits).sort(byPrecedence)[0].key;
}

export function resolveSeason(a) {
  const season = astronomicalSeason(a);
  const holiday = resolveHoliday(a);
  return { season, holiday, key: holiday ?? season };
}

/** The three holiday pages and when the chrome promotes them. */
export const HOLIDAY_PAGES = Object.freeze({
  navidad: { href: '/navidad/', label: 'Navidad', window: (y) => [adventSunday(y), ymd(y + 1, 1, 6)] },
  'semana-santa': { href: '/semana-santa/', label: 'Semana Santa', window: (y) => { const e = easterSunday(y); return [addDays(e, -14), addDays(e, 6)]; } },
  'accion-de-gracias': { href: '/accion-de-gracias/', label: 'Acción de Gracias', window: (y) => [ymd(y, 11, 1), addDays(nthWeekday(y, 11, 4, 4), 3)] },
});

/** The holiday page to promote on this date, or null. */
export function promotion(a) {
  for (const [key, page] of Object.entries(HOLIDAY_PAGES)) {
    for (const y of [a.y - 1, a.y]) {
      const [start, end] = page.window(y);
      if (inRange(a, start, end)) return { key, href: page.href, label: page.label };
    }
  }
  return null;
}

/** The current-or-next promotion window of a holiday page (for its events list). */
export function nextWindow(key, a) {
  const page = HOLIDAY_PAGES[key];
  if (!page) return null;
  for (const y of [a.y - 1, a.y, a.y + 1]) {
    const [start, end] = page.window(y);
    if (cmpYmd(a, end) <= 0) return { start, end };
  }
  return null;
}

const QA_KEY = 'ird.season.qa';
const KNOWN = new Set([...PRECEDENCE, ...SEASON_KEYS]);

/**
 * Preview overrides for QA and for staff checking a season before it starts:
 *   ?temporada=<key>   force a season/holiday key (?temporada=auto clears)
 *   ?fecha=YYYY-MM-DD  pretend today is that church date
 * Kept in sessionStorage so the preview survives navigation.
 */
export function readOverride(search = '', storage = null) {
  const params = new URLSearchParams(search);
  let state = {};
  try { state = JSON.parse(storage?.getItem(QA_KEY) ?? '{}') || {}; } catch { state = {}; }

  const key = params.get('temporada');
  if (key === 'auto') state = {};
  else if (key && KNOWN.has(key)) state.key = key;

  const date = params.get('fecha');
  if (date && parseYmd(date)) state.date = date;

  try {
    if (Object.keys(state).length) storage?.setItem(QA_KEY, JSON.stringify(state));
    else storage?.removeItem(QA_KEY);
  } catch { /* storage unavailable: the override lasts this page only */ }

  return { key: KNOWN.has(state.key) ? state.key : null, date: parseYmd(state.date) };
}

/** Today's season state, honouring any QA override. */
export function currentSeason({ search = '', storage = null, now = new Date() } = {}) {
  const override = readOverride(search, storage);
  const today = override.date ?? churchToday(now);
  const resolved = resolveSeason(today);
  if (override.key) {
    const isSeason = SEASON_KEYS.includes(override.key);
    return {
      today,
      season: isSeason ? override.key : resolved.season,
      holiday: isSeason ? null : override.key,
      key: override.key,
      promotion: promotion(today) ?? forcedPromotion(override.key),
    };
  }
  return { today, ...resolved, promotion: promotion(today) };
}

function forcedPromotion(key) {
  const page = key === 'adviento' || key === 'reyes' ? 'navidad'
    : key === 'resurreccion' ? 'semana-santa'
    : key;
  const p = HOLIDAY_PAGES[page];
  return p ? { key: page, href: p.href, label: p.label } : null;
}
