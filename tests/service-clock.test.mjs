// tests/service-clock.test.mjs
// ─────────────────────────────────────────────────────────────────────────────
// The countdown on the site (js/components/countdown.js) tells people when the
// family next meets. These pin the church-time math in js/lib/service-clock.js
// that is easy to get wrong: Eastern standard vs daylight time, the Sunday a
// clock changes, "now" inside a service, just after it ends, and the labels.
//
// Run: npm test
// ─────────────────────────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const C = await import(pathToFileURL(resolve('js/lib/service-clock.js')).href);
const at = (s) => Date.parse(s);
const SUNDAY = { dow: 0, start: '14:00', end: '16:00' };
const FRIDAY = { dow: 5, start: '19:00', end: '20:30' };

// Church wall time → instant, in winter (EST, UTC−5) and summer (EDT, UTC−4).
assert.equal(C.instant(2026, 12, 20, 14, 0), at('2026-12-20T19:00:00Z'), 'Sunday 2 PM EST');
assert.equal(C.instant(2027, 7, 4, 14, 0), at('2027-07-04T18:00:00Z'), 'Sunday 2 PM EDT');

// The next Sunday service from a Tuesday morning in December.
let o = C.occurrence(SUNDAY, at('2026-12-15T15:00:00Z'));
assert.equal(o.start, at('2026-12-20T19:00:00Z'));
assert.equal(o.k, 5);
assert.equal(C.serviceLabel(o, SUNDAY), 'Domingo 20 de diciembre, 2:00 PM');

// Saturday evening: tomorrow. Sunday 1 PM: today. Sunday 3 PM: still this one (live).
assert.equal(C.serviceLabel(C.occurrence(SUNDAY, at('2026-12-19T23:00:00Z')), SUNDAY), 'Mañana a las 2:00 PM');
o = C.occurrence(SUNDAY, at('2026-12-20T18:00:00Z'));
assert.equal(C.serviceLabel(o, SUNDAY), 'Hoy a las 2:00 PM');
o = C.occurrence(SUNDAY, at('2026-12-20T20:00:00Z'));
assert.ok(at('2026-12-20T20:00:00Z') >= o.start && at('2026-12-20T20:00:00Z') < o.end, 'inside the service window');

// One minute after it ends: next week's.
o = C.occurrence(SUNDAY, at('2026-12-20T21:01:00Z'));
assert.equal(o.start, at('2026-12-27T19:00:00Z'));

// Late Saturday night in Lexington is already Sunday in UTC: still "tomorrow" in church time.
assert.equal(C.occurrence(SUNDAY, at('2026-12-20T03:30:00Z')).k, 1, '10:30 PM Saturday ET');

// The Sunday clocks spring forward (2027-03-14): the service is at 2 PM EDT,
// 23 real hours after 2 PM EST on Saturday.
o = C.occurrence(SUNDAY, at('2027-03-13T19:00:00Z'));
assert.equal(o.start, at('2027-03-14T18:00:00Z'));
assert.equal((o.start - at('2027-03-13T19:00:00Z')) / 3_600_000, 23);

// …and the Sunday they fall back (2027-11-07): 2 PM EST.
assert.equal(C.occurrence(SUNDAY, at('2027-11-06T12:00:00Z')).start, at('2027-11-07T19:00:00Z'));

// Friday prayer service and its labels.
o = C.occurrence(FRIDAY, at('2026-12-15T15:00:00Z'));
assert.equal(o.start, at('2026-12-19T00:00:00Z'), 'Friday 7 PM EST');
assert.equal(C.serviceLabel(o, FRIDAY), 'Viernes 18 de diciembre, 7:00 PM');
assert.equal(C.time12('20:30'), '8:30 PM');
assert.equal(C.time12('09:05'), '9:05 AM');
assert.equal(C.time12('00:00'), '12:00 AM');

console.log('service-clock: all assertions passed');
