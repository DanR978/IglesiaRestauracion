// tests/seasons.test.mjs
// ─────────────────────────────────────────────────────────────────────────────
// The church calendar engine (js/lib/seasons.js) decides what the whole site
// celebrates, unattended, every day of the year. These pin the dates that are
// easy to get wrong: movable feasts, nth-weekday holidays, the overlaps
// (Thanksgiving vs. Advent, Día de las Madres vs. Pentecostés), year
// boundaries and the church-time midnight.
//
// Run: npm test
// ─────────────────────────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const S = await import(pathToFileURL(resolve('js/lib/seasons.js')).href);
const d = (s) => S.parseYmd(s);
const iso = (a) => S.isoYmd(a);

// Easter (computus) against published dates.
for (const [y, e] of [[2008, '2008-03-23'], [2019, '2019-04-21'], [2024, '2024-03-31'], [2025, '2025-04-20'],
  [2026, '2026-04-05'], [2027, '2027-03-28'], [2028, '2028-04-16'], [2029, '2029-04-01'], [2030, '2030-04-21'], [2038, '2038-04-25']]) {
  assert.equal(iso(S.easterSunday(y)), e, `Easter ${y}`);
}

// nth-weekday holidays.
assert.equal(iso(S.nthWeekday(2026, 11, 4, 4)), '2026-11-26', 'Thanksgiving 2026');
assert.equal(iso(S.nthWeekday(2028, 11, 4, 4)), '2028-11-23', 'Thanksgiving 2028');
assert.equal(iso(S.nthWeekday(2027, 5, 0, 2)), '2027-05-09', 'Mother\'s Day 2027');
assert.equal(iso(S.nthWeekday(2028, 6, 0, 3)), '2028-06-18', 'Father\'s Day 2028');

// First Sunday of Advent, including a Christmas that falls on Sunday (2022).
for (const [y, a] of [[2022, '2022-11-27'], [2026, '2026-11-29'], [2027, '2027-11-28'], [2028, '2028-12-03'], [2030, '2030-12-01']]) {
  assert.equal(iso(S.adventSunday(y)), a, `Advent ${y}`);
}

const key = (s) => S.resolveSeason(d(s)).key;

// Holidays and their precedence.
assert.equal(key('2026-12-15'), 'adviento');
assert.equal(key('2026-11-29'), 'accion-de-gracias', 'Thanksgiving week beats the first Sunday of Advent');
assert.equal(key('2026-11-30'), 'adviento');
assert.equal(key('2026-12-24'), 'navidad');
assert.equal(key('2026-12-30'), 'navidad');
assert.equal(key('2026-12-31'), 'ano-nuevo');
assert.equal(key('2027-01-05'), 'ano-nuevo');
assert.equal(key('2027-01-06'), 'reyes');
assert.equal(key('2027-01-07'), 'invierno');
assert.equal(key('2027-03-21'), 'semana-santa', 'Domingo de Ramos 2027');
assert.equal(key('2027-03-26'), 'semana-santa', 'Viernes Santo 2027');
assert.equal(key('2027-03-28'), 'resurreccion');
assert.equal(key('2027-04-03'), 'resurreccion');
assert.equal(key('2027-05-10'), 'dia-madres', 'May 10 is a core day; it beats Pentecost week');
assert.equal(key('2027-05-11'), 'pentecostes');
assert.equal(key('2027-05-16'), 'pentecostes', 'Pentecost Sunday 2027');
assert.equal(key('2026-05-10'), 'dia-madres');
assert.equal(key('2026-06-21'), 'dia-padre');

// Seasons on their boundaries.
assert.equal(key('2027-03-19'), 'invierno');
assert.equal(key('2027-03-20'), 'primavera');
assert.equal(key('2027-06-12'), 'primavera');
assert.equal(key('2026-06-22'), 'verano');
assert.equal(key('2026-09-21'), 'verano');
assert.equal(key('2026-09-22'), 'otono');
assert.equal(S.resolveSeason(d('2026-12-21')).season, 'invierno');

// Holiday-page promotion, across the new year.
const promo = (s) => S.promotion(d(s))?.key ?? null;
assert.equal(promo('2026-11-28'), 'accion-de-gracias');
assert.equal(promo('2026-11-30'), 'navidad');
assert.equal(promo('2027-01-03'), 'navidad', 'January still promotes the previous Advent\'s Christmas');
assert.equal(promo('2027-01-07'), null);
assert.equal(promo('2027-03-14'), 'semana-santa');
assert.equal(promo('2027-04-03'), 'semana-santa');
assert.equal(promo('2027-04-04'), null);
assert.equal(promo('2026-10-31'), null);
assert.equal(promo('2026-11-01'), 'accion-de-gracias');

// Out-of-season holiday pages look ahead to their next window.
const win = S.nextWindow('navidad', d('2027-02-01'));
assert.equal(iso(win.start), '2027-11-28');
assert.equal(iso(win.end), '2028-01-06');
assert.equal(iso(S.nextWindow('navidad', d('2027-01-02')).start), '2026-11-29');

// Church time: 03:30 UTC on Dec 24 is still Dec 23 in Lexington.
assert.equal(iso(S.churchToday(new Date('2026-12-24T03:30:00Z'))), '2026-12-23');
assert.equal(iso(S.churchToday(new Date('2026-12-24T05:30:00Z'))), '2026-12-24');
// Across the March DST change.
assert.equal(iso(S.churchToday(new Date('2027-03-14T06:30:00Z'))), '2027-03-14');

// QA overrides.
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const store = mem();
assert.equal(S.currentSeason({ search: '?temporada=navidad', storage: store }).key, 'navidad');
assert.equal(S.currentSeason({ search: '', storage: store }).key, 'navidad', 'override persists for the session');
assert.notEqual(S.currentSeason({ search: '?temporada=auto', storage: store, now: new Date('2026-07-01T12:00:00Z') }).key, 'navidad');
assert.equal(S.currentSeason({ search: '?temporada=<script>', storage: mem(), now: new Date('2026-07-01T12:00:00Z') }).key, 'verano', 'unknown keys are ignored');
assert.equal(S.currentSeason({ search: '?fecha=2027-03-28', storage: mem() }).key, 'resurreccion');
assert.equal(S.parseYmd('2027-02-30'), null, 'impossible dates are rejected');

console.log('seasons: all assertions passed');
