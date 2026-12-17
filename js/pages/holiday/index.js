/* ============================================================================
 * /js/pages/holiday/index.js — entry for /navidad/, /semana-santa/,
 * /accion-de-gracias/ (D-042)
 * ----------------------------------------------------------------------------
 * <body data-holiday="navidad|semana-santa|accion-de-gracias"> picks the
 * events window; each page's interactive moment mounts when its markup is
 * present: the Isaías 9:6 names, the Holy Week stepper, the gratitude cards.
 *
 * Usage: <script type="module" src="/js/pages/holiday/index.js"></script>
 * ========================================================================== */
import { mountSeasonEvents } from './events.js';
import { createTabs } from './tabs.js';
import { mountWeek } from './week.js';
import { mountThanks } from './thanks.js';

function init() {
  const key = document.body.dataset.holiday;
  if (key) mountSeasonEvents(document.getElementById('holidayEvents'), key);

  const names = document.querySelector('.hol-names [data-tablist]');
  if (names) createTabs(names).enable();

  mountWeek(document.querySelector('[data-week]'));
  mountThanks(document.querySelector('[data-thanks]'));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
