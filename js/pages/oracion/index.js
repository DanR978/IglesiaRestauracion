/* ============================================================================
 * /js/pages/oracion/index.js — /oracion/ «Oramos por ti» (D-042)
 * ----------------------------------------------------------------------------
 * Page entry: the four-step prayer request (request.js) and «Ora ahora», the
 * Lord's Prayer prayed line by line (prayer.js). The Friday countdown is the
 * shared component site.js mounts; the FAQ is wired by js/main.js.
 *
 * Usage: <script type="module" src="/js/pages/oracion/index.js"></script>
 * ========================================================================== */
import { initRequest } from './request.js';
import { initGuidedPrayer } from './prayer.js';

const form = document.getElementById('prayerRequest');
if (form) initRequest(form);

const prayer = document.querySelector('[data-prayer]');
if (prayer) initGuidedPrayer(prayer);
