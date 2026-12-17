/* ============================================================================
 * /js/components/biz-card.js — the footer's business card turns over (D-044)
 * ----------------------------------------------------------------------------
 * «Horarios» on the front turns the card to the weekly schedule; «Contacto»
 * turns it back. The face out of view is inert, so its links and button
 * can't be reached; focus lands on what the new face shows. The back's art
 * is fetched once the card is near the viewport. Without JS the buttons stay
 * hidden and the card is the front, as printed.
 *
 * Usage: loaded by /js/app/chrome.js — no exports.
 *   <article class="biz-card" data-biz-card> … [data-card-turn] …
 * ========================================================================== */

function wire(card) {
  if (card.dataset.bizCardReady) return;
  const front = card.querySelector('.biz-card__front');
  const back = card.querySelector('.biz-card__back');
  if (!front || !back) return;
  card.dataset.bizCardReady = '1';

  card.querySelectorAll('[data-card-turn]').forEach((btn) => { btn.hidden = false; });
  back.inert = true;

  card.addEventListener('click', (e) => {
    if (!e.target.closest('[data-card-turn]')) return;
    const toBack = !card.classList.contains('is-turned');
    card.classList.add('is-near');
    card.classList.toggle('is-turned', toBack);
    front.inert = toBack;
    back.inert = !toBack;
    const target = toBack ? back.querySelector('.biz-card__title') : front.querySelector('[data-card-turn]');
    target?.focus({ preventScroll: true });
  });

  const warm = () => card.classList.add('is-near');
  card.addEventListener('pointerenter', warm, { once: true });
  card.addEventListener('focusin', warm, { once: true });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((en) => en.isIntersecting)) return;
      io.disconnect();
      warm();
    }, { rootMargin: '400px 0px' });
    io.observe(card);
  } else {
    warm();
  }
}

function init() {
  document.querySelectorAll('[data-biz-card]').forEach(wire);
}

// Pages that fetch the footer at runtime (js/include.js) get it late.
document.addEventListener('footer:ready', init);

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
