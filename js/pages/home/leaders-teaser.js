/* ============================================================================
 * /js/pages/home/leaders-teaser.js — real faces from the leaders directory (D-044)
 * ----------------------------------------------------------------------------
 * One face per ministry, read through js/lib/leaders.js: the first member with
 * a photo, in the directory's own order (the pastor's section first, each
 * section's leader first); a ministry with no photo is left out. Up to five,
 * then a «Ver más» face that opens /lideres/, where the full list lives.
 * They stand in depth like the event flyers (js/components/depth-carousel.js):
 * one in front, named under the row with its ministry, the others beside it
 * smaller and shaded.
 * The faces arrive gathered: stacked behind the first like a hand of cards,
 * then fanned out to their places, the name following, the first time the
 * section comes into view. With reduced motion they are simply in place.
 *
 * Usage (index.html): <div id="homeLeaders"></div>
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { fetchDirectory, photoUrl } from '/js/lib/leaders.js';
import { depthCarousel } from '/js/components/depth-carousel.js';

const MAX = 5;
const MORE = { ministry: 'Todos los ministerios', name: 'Todos nuestros líderes', role: '' };

/** Hold the faces gathered until the row is in view, then fan them out. */
function fanOut(root, count) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  root.classList.add('is-gathered');
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    // Let the gathered hand be seen for a moment before it opens.
    setTimeout(() => {
      root.classList.add('is-opening');
      root.classList.remove('is-gathered');
      // The last face lands after its stagger + the 0.8s transition.
      setTimeout(() => root.classList.remove('is-opening'), 900 + count * 70);
    }, 250);
  }, { threshold: 0.45 });
  io.observe(root);
}

async function init() {
  const host = document.getElementById('homeLeaders');
  if (!host) return;
  const { data, error } = await fetchDirectory();
  if (error) {
    render(host, html`<div class="empty-state"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i><p>No pudimos cargar a los líderes. <a href="/lideres/">Míralos en su página</a>.</p></div>`);
    return;
  }
  const people = data
    .map((section) => {
      const member = (section.members ?? []).find((m) => m.photo_path);
      return member && { ...member, ministry: section.name };
    })
    .filter(Boolean)
    .slice(0, MAX);
  if (!people.length) {
    render(host, html`<div class="empty-state"><i class="fas fa-users" aria-hidden="true"></i><p>Conoce a nuestros líderes en <a href="/lideres/">su página</a>.</p></div>`);
    return;
  }

  render(host, html`<div class="home-leaders__carousel">
    <div class="home-leaders__stage" role="group" aria-roledescription="carrusel" aria-label="Nuestros líderes">
      <div class="home-leaders__track">
        ${people.map((m) => html`<button type="button" class="home-leaders__face" aria-label="${[m.name, m.role, m.ministry].filter(Boolean).join(', ')}">
          <img class="home-leaders__photo" src="${photoUrl(m.photo_path)}" alt="" loading="lazy" decoding="async" width="200" height="200">
        </button>`)}
        <a class="home-leaders__face home-leaders__face--more" href="/lideres/">
          <span class="home-leaders__more">Ver más<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        </a>
      </div>
    </div>
    <div class="home-leaders__bar">
      <button type="button" class="home-leaders__arrow" data-prev aria-label="Líder anterior"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="home-leaders__now" aria-live="polite">
        <p class="home-leaders__ministry"></p>
        <p class="home-leaders__name"></p>
        <p class="home-leaders__role"></p>
      </div>
      <button type="button" class="home-leaders__arrow" data-next aria-label="Líder siguiente"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
  </div>`);

  const root = host.querySelector('.home-leaders__carousel');
  const now = root.querySelector('.home-leaders__now');
  depthCarousel(root.querySelector('.home-leaders__stage'), {
    items: '.home-leaders__face',
    prev: root.querySelector('[data-prev]'),
    next: root.querySelector('[data-next]'),
    mode: 'line',
    onChange: (i) => {
      const who = people[i] ?? MORE;
      now.querySelector('.home-leaders__ministry').textContent = who.ministry ?? '';
      now.querySelector('.home-leaders__name').textContent = who.name;
      now.querySelector('.home-leaders__role').textContent = who.role ?? '';
    },
  });
  fanOut(root, people.length + 1);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
