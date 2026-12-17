/* ============================================================================
 * /js/app/chrome.js — what every public page shares (D-044)
 * ----------------------------------------------------------------------------
 * Loaded from every page's <head> (scripts/build-heads.mjs) as a module, so a
 * page always gets the chrome that matches its HTML, even when a cached
 * main.js is older. Each import wires itself:
 *   site-head.js   header bar, desktop menu, mobile menu
 *   season-ui.js   today's season/holiday on <html data-season-key>
 *   season-sky.js  seasonal snow, leaves or palms (the footer switch pauses it)
 *   rhythm.js      «Hoy» / «Reunidos ahora» on the weekly schedule
 *   biz-card.js    the footer's business card turns over to the schedule
 *   countdown.js   the live countdown to the next service ([data-countdown])
 *
 * Usage: <script type="module" src="/js/app/chrome.js"></script> — no exports.
 * ========================================================================== */
import './site-head.js';
import './season-ui.js';
import './season-sky.js';
import './rhythm.js';
import '/js/components/biz-card.js';
import '/js/components/countdown.js';
