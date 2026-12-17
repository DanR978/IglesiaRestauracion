/* ============================================================================
 * /js/pages/home/leaders-teaser.js — real faces from the leaders directory (D-044)
 * ----------------------------------------------------------------------------
 * Up to six people with a photo, in the directory's own order (the pastor's
 * section first), read through js/lib/leaders.js. The full list, with each
 * ministry, lives on /lideres/.
 *
 * Usage (index.html): <div id="homeLeaders"></div>
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { fetchDirectory, photoUrl } from '/js/lib/leaders.js';

const MAX = 6;

async function init() {
  const host = document.getElementById('homeLeaders');
  if (!host) return;
  const { data, error } = await fetchDirectory();
  if (error) {
    render(host, html`<div class="empty-state"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i><p>No pudimos cargar a los líderes. <a href="/lideres/">Míralos en su página</a>.</p></div>`);
    return;
  }
  const people = data.flatMap((section) => section.members ?? []).filter((m) => m.photo_path).slice(0, MAX);
  if (!people.length) {
    render(host, html`<div class="empty-state"><i class="fas fa-users" aria-hidden="true"></i><p>Conoce a nuestros líderes en <a href="/lideres/">su página</a>.</p></div>`);
    return;
  }
  render(host, html`<ul class="home-leaders__list">${people.map((m) => html`
    <li class="home-leaders__person">
      <img class="home-leaders__photo" src="${photoUrl(m.photo_path)}" alt="" loading="lazy" decoding="async" width="200" height="200">
      <p class="home-leaders__name">${m.name}</p>
      ${m.role ? html`<p class="home-leaders__role">${m.role}</p>` : ''}
    </li>`)}</ul>`);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
