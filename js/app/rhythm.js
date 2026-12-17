/* ============================================================================
 * /js/app/rhythm.js — live status on the weekly rhythm (D-044)
 * ----------------------------------------------------------------------------
 * The service list is static HTML (crawlable, works without JS). This only
 * adds "Reunidos ahora" / "Hoy" / "Mañana" to the matching item, computed in
 * church time, and refreshes each minute while the tab is visible.
 *   <li class="rhythm__item" data-dow="0" data-start="14:00" data-end="16:00">
 *
 * Usage: loaded by /js/app/chrome.js — no exports.
 * ========================================================================== */
import { churchNow } from '/js/lib/seasons.js';

const minutes = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
};

function statusFor(item, now) {
  const dow = Number(item.dataset.dow);
  const nowMin = now.h * 60 + now.min;
  if (dow === now.dow) {
    if (nowMin >= minutes(item.dataset.start) && nowMin < minutes(item.dataset.end)) return ['Reunidos ahora', true];
    if (nowMin < minutes(item.dataset.start)) return ['Hoy', false];
  }
  if (dow === (now.dow + 1) % 7) return ['Mañana', false];
  return null;
}

function update() {
  const now = churchNow();
  for (const item of document.querySelectorAll('[data-rhythm] .rhythm__item[data-dow]')) {
    item.querySelector('.rhythm__status')?.remove();
    const status = statusFor(item, now);
    if (!status) continue;
    const chip = document.createElement('span');
    chip.className = `rhythm__status${status[1] ? ' rhythm__status--now' : ''}`;
    chip.textContent = status[0];
    item.append(chip);
  }
}

let ticking = false;
function init() {
  if (!document.querySelector('[data-rhythm]')) return;
  update();
  if (ticking) return;
  ticking = true;
  setInterval(() => { if (document.visibilityState === 'visible') update(); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') update(); });
}

// Pages that fetch the header/footer at runtime (js/include.js) get them late.
document.addEventListener('header:ready', init);
document.addEventListener('footer:ready', init);

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
