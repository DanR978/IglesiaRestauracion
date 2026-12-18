/* ============================================================================
 * /js/pages/oracion/prayer.js — «Ora ahora», the Lord's Prayer line by line
 * ----------------------------------------------------------------------------
 * Without JS the section shows Mateo 6:9–13 whole. With it, the prayer is
 * prayed one line at a time: the line in serif and, under it, a short prompt
 * for praying it in your own words. The reader moves on with Siguiente /
 * Anterior (or ←/→ inside the widget) at their own pace; the last button says
 * «Amén» and leads to the Friday prayer service. Every line sits in the same
 * grid cell (css/pages/oracion.css), so the controls never move. A polite
 * live region reads each new line; with reduced motion lines simply swap.
 *
 * Usage: import { initGuidedPrayer } from './prayer.js'; initGuidedPrayer(root);
 * ========================================================================== */

export function initGuidedPrayer(root) {
  const lines = [...root.querySelectorAll('[data-line]')];
  const guides = [...root.querySelectorAll('[data-guide]')];
  const guideList = root.querySelector('[data-guides]');
  const ref = root.querySelector('[data-prayer-ref]');
  const controls = root.querySelector('[data-prayer-controls]');
  const prev = root.querySelector('[data-prayer-prev]');
  const next = root.querySelector('[data-prayer-next]');
  const now = root.querySelector('[data-prayer-now]');
  const total = root.querySelector('[data-prayer-total]');
  const end = root.querySelector('[data-prayer-end]');
  const endTitle = root.querySelector('[data-prayer-end-title]');
  const restart = root.querySelector('[data-prayer-restart]');
  const live = root.querySelector('[data-prayer-live]');
  if (!lines.length || guides.length !== lines.length || !guideList || !controls || !end) return;

  let index = 0;

  const show = (n, announce) => {
    index = n;
    lines.forEach((el, i) => el.classList.toggle('is-current', i === n));
    guides.forEach((el, i) => el.classList.toggle('is-current', i === n));
    ref.textContent = lines[n].dataset.ref;
    now.textContent = String(n + 1);
    prev.setAttribute('aria-disabled', String(n === 0));
    next.textContent = n === lines.length - 1 ? 'Amén' : 'Siguiente';
    if (announce) {
      live.textContent = `Línea ${n + 1} de ${lines.length}. ${lines[n].textContent} ${guides[n].textContent}`;
    }
  };

  const finish = () => {
    guideList.hidden = true;
    controls.hidden = true;
    end.hidden = false;
    endTitle.focus({ preventScroll: true });
  };

  const forward = () => (index < lines.length - 1 ? show(index + 1, true) : finish());
  const backward = () => { if (index > 0) show(index - 1, true); };

  next.addEventListener('click', forward);
  prev.addEventListener('click', backward);

  restart.addEventListener('click', () => {
    end.hidden = true;
    guideList.hidden = false;
    controls.hidden = false;
    show(0, true);
    next.focus();
  });

  root.addEventListener('keydown', (e) => {
    if (!end.hidden || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); forward(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); backward(); }
  });

  total.textContent = String(lines.length);
  root.classList.add('is-guided');
  guideList.hidden = false;
  controls.hidden = false;
  show(0, false);
}
