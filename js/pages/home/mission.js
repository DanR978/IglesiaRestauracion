/* ============================================================================
 * /js/pages/home/mission.js — «Nuestra misión»: adorar, amar, compartir (D-042)
 * ----------------------------------------------------------------------------
 * Three arches, one tablist. The selected way widens (css/pages/home/home.css
 * keys the columns off [data-active]), its photo settles in, its gold drawing
 * draws and its one-liner (the tabpanel) shows. Hover (mouse), focus, tap or
 * a swipe on phones selects; ←/→, Home and End move between the three
 * (automatic activation). While the stage is in view and nobody is hovering
 * or focused inside it, it advances every STEP_MS — never under reduced
 * motion, and never again once someone has chosen a way themselves.
 * Without JS the first way shows and every one-liner is listed.
 *
 * Usage (index.html):
 *   <div data-mission data-active="0">
 *     <div role="tablist"><button role="tab" aria-controls="p0" aria-selected="true">…</button>…</div>
 *     <p role="tabpanel" id="p0">…</p><p role="tabpanel" id="p1" hidden>…</p>…</div>
 *   <script type="module" src="/js/pages/home/mission.js"></script>  — no exports.
 * ========================================================================== */
const STEP_MS = 5200;
const HOVER_INTENT_MS = 120;
const SWIPE_PX = 40;

const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

function mount(stage) {
  const tabs = [...stage.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  if (tabs.length < 2 || panels.some((p) => !p)) return;

  let active = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  let auto = !reduce?.matches;
  let inView = false;
  let hovering = false;
  let focused = false;
  let timer = 0;
  let intent = 0;

  const select = (i, { focus = false } = {}) => {
    const next = (i + tabs.length) % tabs.length;
    if (focus) tabs[next].focus();
    if (next === active) return;
    active = next;
    tabs.forEach((tab, n) => {
      const on = n === next;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panels[n].hidden = !on;
    });
    stage.dataset.active = String(next);
  };

  const schedule = () => {
    clearTimeout(timer);
    if (!auto || !inView || hovering || focused || document.hidden) return;
    timer = setTimeout(() => {
      select(active + 1);
      schedule();
    }, STEP_MS);
  };

  // Someone chose a way: the stage stops moving on its own.
  const choose = (i, opts) => {
    auto = false;
    clearTimeout(timer);
    select(i, opts);
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => choose(i));
    tab.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(intent);
      intent = setTimeout(() => select(i), HOVER_INTENT_MS);
    });
    tab.addEventListener('pointerleave', () => clearTimeout(intent));
  });

  stage.querySelector('[role="tablist"]')?.addEventListener('keydown', (e) => {
    const moves = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: tabs.length - 1 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    choose(moves[e.key], { focus: true });
  });

  stage.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    hovering = true;
    schedule();
  });
  stage.addEventListener('pointerleave', () => {
    hovering = false;
    schedule();
  });
  stage.addEventListener('focusin', () => {
    focused = true;
    schedule();
  });
  stage.addEventListener('focusout', (e) => {
    if (stage.contains(e.relatedTarget)) return;
    focused = false;
    schedule();
  });

  // Phones: swipe across the arch.
  let x0 = null;
  let y0 = 0;
  stage.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    choose(active + (dx < 0 ? 1 : -1));
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }, { threshold: 0.45 }).observe(stage);
  }
  document.addEventListener('visibilitychange', schedule);
  reduce?.addEventListener?.('change', () => {
    if (reduce.matches) {
      auto = false;
      clearTimeout(timer);
    }
  });

  stage.classList.add('is-ready');
}

function init() {
  document.querySelectorAll('[data-mission]').forEach(mount);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
