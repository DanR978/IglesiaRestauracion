/* ============================================================================
 * /js/pages/home/leaders-teaser.js — real faces from the leaders directory (D-044)
 * ----------------------------------------------------------------------------
 * Up to six people with a photo, in the directory's own order (the pastor's
 * section first), read through js/lib/leaders.js. The full list, with each
 * ministry, lives on /lideres/.
 * The faces arrive gathered: overlapping in the middle like a hand of cards,
 * then fan out to their places, names following, the first time the section
 * comes into view. With reduced motion they are simply in place.
 *
 * Usage (index.html): <div id="homeLeaders"></div>
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { fetchDirectory, photoUrl } from '/js/lib/leaders.js';

const MAX = 6;
const GATHER = 0.86;   // how far each face moves toward the middle (1 = all on one spot)

/** Gather the faces toward the middle of the list, then fan them out in view. */
function fanOut(list) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const people = [...list.children];
  const box = list.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + Math.min(box.height, 160) / 2;
  people.forEach((person, i) => {
    const photo = person.querySelector('.home-leaders__photo') ?? person;
    const r = photo.getBoundingClientRect();
    person.style.setProperty('--i', i);
    person.style.setProperty('--fx', `${((cx - (r.left + r.width / 2)) * GATHER).toFixed(1)}px`);
    person.style.setProperty('--fy', `${((cy - (r.top + r.height / 2)) * GATHER).toFixed(1)}px`);
    person.style.setProperty('--fr', `${(i - (people.length - 1) / 2) * 5}deg`);
  });
  list.classList.add('is-gathered');
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    // Let the gathered hand be seen for a moment before it opens.
    setTimeout(() => list.classList.remove('is-gathered'), 250);
  }, { threshold: 0.45 });
  io.observe(list);
}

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
  const list = host.querySelector('.home-leaders__list');
  if (list) fanOut(list);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
