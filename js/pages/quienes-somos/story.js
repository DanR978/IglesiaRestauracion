/* ============================================================================
 * /js/pages/quienes-somos/story.js — «¿Por qué Restauración?» (D-042)
 * ----------------------------------------------------------------------------
 * The sticky scroll story on /quienes-somos/. Above 768px, with motion
 * allowed, the section becomes a sticky stage: as each of the four panels
 * (puerta, cruz, camino, veta) reaches the middle of the viewport, its part of
 * the mark is traced. css/pages/quienes-somos.css reads `data-step` on the
 * section. Phones, reduced motion and no-JS keep four static stacked panels,
 * each with its own small figure.
 *
 * Also gives the pastor photo its initials fallback: a photo that fails to
 * load is removed, uncovering the initials underneath (no inline onerror).
 *
 * Usage: <script type="module" src="/js/pages/quienes-somos/story.js"></script>
 * ========================================================================== */

const LIVE_QUERY = '(min-width: 769px) and (prefers-reduced-motion: no-preference)';

function initStory(section) {
  const steps = [...section.querySelectorAll('.qs-step')];
  const head = section.querySelector('.qs-story__head');
  if (!steps.length || !head) return;

  const mq = window.matchMedia(LIVE_QUERY);
  let io = null;

  const setStep = (n) => {
    section.dataset.step = String(n);
    steps.forEach((el, i) => el.classList.toggle('is-active', i + 1 === n));
  };

  // A thin band across the middle of the viewport: whichever panel crosses it
  // is the current one. The heading counts as step 0, so scrolling back up
  // past the first panel un-draws the mark.
  const start = () => {
    section.classList.add('is-live');
    setStep(0);
    io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const i = steps.indexOf(entry.target);
        setStep(i + 1);
      }
    }, { rootMargin: '-48% 0px -48% 0px' });
    io.observe(head);
    steps.forEach((el) => io.observe(el));
  };

  const stop = () => {
    io?.disconnect();
    io = null;
    section.classList.remove('is-live');
    delete section.dataset.step;
    steps.forEach((el) => el.classList.remove('is-active'));
  };

  const sync = () => (mq.matches ? (io || start()) : stop());
  mq.addEventListener('change', sync);
  sync();
}

function initPhotoFallback() {
  for (const img of document.querySelectorAll('img[data-fallback-img]')) {
    const drop = () => img.remove();
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) drop();
    else img.addEventListener('error', drop, { once: true });
  }
}

const story = document.querySelector('[data-story]');
if (story) initStory(story);
initPhotoFallback();
