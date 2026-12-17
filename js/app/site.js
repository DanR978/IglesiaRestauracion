/* ============================================================================
 * /js/app/site.js — the redesign's chrome entry point (D-042)
 * ----------------------------------------------------------------------------
 * Loaded from every page head (scripts/build-heads.mjs). Deliberately has no
 * Supabase dependency, so the header, menu and motion work even when the
 * CDN or config is unavailable and js/main.js fails to link.
 *
 * Usage: <script type="module" src="/js/app/site.js"></script> — no exports.
 * ========================================================================== */
import './loader.js';
import './site-nav.js';
import './season-ui.js';
import './season-sky.js';
import './motion.js';
import './rhythm.js';
import '/js/components/countdown.js';

function setYear() {
  for (const el of document.querySelectorAll('#currentYear, [data-current-year]')) {
    el.textContent = String(new Date().getFullYear());
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setYear, { once: true });
else setYear();
document.addEventListener('footer:ready', setYear);
