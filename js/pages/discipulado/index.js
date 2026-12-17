import { escapeHtml } from '/js/utils/escape.js';
// js/pages/discipulado/index.js
// ─────────────────────────────────────────────────────────────────────────────
// Public Discipulado page wiring:
//   • «Cómo empieza un grupo» scenes (./flow.js) and the five-level plant
//     (./growth.js, driven from LEVELS in lib/discipleship.js)
//   • Loads & renders open/active groups from Supabase
//   • Builds the 7-day schedule strip from those groups
//
// Signup happens per-group, via the wizard popup on /discipulado/grupo/.
// General interest (no group yet) goes through the «Estoy interesado» popup.
// ─────────────────────────────────────────────────────────────────────────────

import {
  WEEKDAYS,
  DISPLAY_STATUS_LABEL, displayStatus, spotsRemaining,
  fetchPublicGroups, subscribeGroups,
  formatSchedule, formatDateRange, levelMeta,
} from '/js/lib/discipleship.js';
import { openInterestPopup } from './interest-popup.js';
import { initFlow } from './flow.js';
import { initGrowth } from './growth.js';
import { richToPlain } from '/js/lib/sanitize-html.js';

// The shared formatters join with « · » and « → »; on this page they read as words.
const scheduleText = (g) => formatSchedule(g).replace(' · ', ', ');
const rangeText = (g) => {
  const r = formatDateRange(g);
  return r.includes(' → ') ? `Del ${r.replace(' → ', ' al ')}` : r;
};

/* ── Groups list ──────────────────────────────────────────────────────────── */
function renderGroups(groups) {
  const root = document.getElementById('dscpGroups');
  if (!root) return;

  if (!groups.length) {
    root.innerHTML = `
      <div class="dscp-empty">
        <p class="dscp-empty__title">Pronto anunciaremos nuevos grupos</p>
        <p>Llena el formulario abajo y te avisaremos cuando abramos el siguiente grupo.</p>
      </div>`;
    return;
  }

  root.innerHTML = groups.map(g => {
    const meta = levelMeta(g.level);
    const display = displayStatus(g);                          // open | full | in_progress | completed
    const filled = g.member_count ?? 0;
    const cap    = g.capacity;
    const remaining = spotsRemaining(g);
    const pct = cap ? Math.min(100, Math.round((filled / cap) * 100)) : 0;
    const detailUrl = g.slug
      ? `/discipulado/grupo/?slug=${encodeURIComponent(g.slug)}`
      : `/discipulado/grupo/?id=${encodeURIComponent(g.id)}`;

    let ctaHtml = '';
    if (display === 'open') {
      ctaHtml = `<a class="dscp-group__cta" href="${detailUrl}">Quiero unirme</a>`;
    } else if (display === 'full') {
      ctaHtml = `<a class="dscp-group__cta dscp-group__cta--soft" href="${detailUrl}">Unirme a la lista de espera</a>`;
    } else if (display === 'in_progress') {
      ctaHtml = `<a class="dscp-group__cta dscp-group__cta--muted" href="${detailUrl}">Ver más información</a>`;
    }

    // Capacity strip — only shown when capacity is set
    const capacityHtml = cap != null ? `
      <div class="dscp-cap">
        <div class="dscp-cap__row">
          <span class="dscp-cap__count"><strong>${filled}/${cap}</strong> lugares ocupados</span>
          ${remaining > 0 && display === 'open'
            ? `<span class="dscp-cap__remaining">${remaining} ${remaining === 1 ? 'disponible' : 'disponibles'}</span>`
            : display === 'full' ? `<span class="dscp-cap__remaining dscp-cap__remaining--full">Sin lugares</span>` : ''}
        </div>
        <div class="dscp-cap__bar" aria-hidden="true">
          <div class="dscp-cap__bar-fill dscp-cap__bar-fill--${display}" style="width:${pct}%"></div>
        </div>
      </div>` : '';

    return `
      <article class="dscp-group animate-fade-in" data-threshold="0.3" data-group-status="${display}">
        <div class="dscp-group__top">
          <span class="dscp-group__level">Nivel ${escapeHtml(g.level)}: ${escapeHtml(meta.label)}</span>
          <span class="dscp-group__status dscp-group__status--${display}">${escapeHtml(DISPLAY_STATUS_LABEL[display] || '')}</span>
        </div>
        <h3 class="dscp-group__name">${escapeHtml(g.name)}</h3>
        ${richToPlain(g.description) ? `<p class="dscp-group__desc">${escapeHtml(richToPlain(g.description))}</p>` : ''}
        <ul class="dscp-group__meta">
          <li><i class="fas fa-calendar-week" aria-hidden="true"></i> ${escapeHtml(scheduleText(g)) || 'Horario por definir'}</li>
          ${g.location_name ? `<li><i class="fas fa-house" aria-hidden="true"></i> ${escapeHtml(g.location_name)}${g.location_address ? `, ${escapeHtml(g.location_address)}` : ''}</li>` : ''}
          ${g.starts_on ? `<li><i class="fas fa-flag" aria-hidden="true"></i> ${escapeHtml(rangeText(g))}</li>` : ''}
          ${g.leader_name ? `<li><i class="fas fa-user" aria-hidden="true"></i> Lidera: ${escapeHtml(g.leader_name)}</li>` : ''}
        </ul>
        ${capacityHtml}
        ${ctaHtml}
      </article>`;
  }).join('');
}

/* ── 7-day schedule strip ─────────────────────────────────────────────────── */
function renderSchedule(groups) {
  const root = document.getElementById('dscpSchedule');
  if (!root) return;
  // Count active groups per weekday
  const byDay = Object.fromEntries(WEEKDAYS.map(w => [w.value, 0]));
  groups.forEach(g => { if (g.meeting_day && g.meeting_day in byDay) byDay[g.meeting_day]++; });

  root.innerHTML = WEEKDAYS.map(w => {
    const count = byDay[w.value];
    const has = count > 0;
    return `
      <div class="dscp-day ${has ? 'dscp-day--has-event' : ''} animate-fade-in" data-threshold="0.3">
        <span class="dscp-day__name">${w.label.slice(0, 3)}</span>
        <span class="dscp-day__count ${has ? '' : 'dscp-day__count--zero'}">${count}</span>
        <span class="dscp-day__label">${has ? (count === 1 ? 'grupo' : 'grupos') : '—'}</span>
      </div>`;
  }).join('');
}

/* ── Utilities ────────────────────────────────────────────────────────────── */


/* ── Boot ─────────────────────────────────────────────────────────────────── */
async function refreshGroups() {
  const groups = await fetchPublicGroups();
  renderGroups(groups);
  renderSchedule(groups);
}

document.addEventListener('DOMContentLoaded', async () => {
  initFlow(document.getElementById('como-empieza'));
  initGrowth(document.getElementById('niveles'));

  // "Estoy interesado" CTA (and the last scene's «Déjanos tus datos») — the interest popup
  document.getElementById('dscpInterestBtn')?.addEventListener('click', () => openInterestPopup());
  document.querySelectorAll('[data-interest-open]').forEach((b) => b.addEventListener('click', () => openInterestPopup()));

  await refreshGroups();

  // Realtime: re-render if pastor publishes/edits a group while user is on the page
  subscribeGroups(refreshGroups);
});
