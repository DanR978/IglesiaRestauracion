/* ============================================================================
 * /js/app/hero-video.js — the homepage hero's background loop (D-042)
 * ----------------------------------------------------------------------------
 * The poster <img> is always in the HTML and is the LCP. The short silent loop
 * is layered on top only when it is welcome: motion allowed, no Save-Data, and
 * either no Network Information API (Safari/Firefox) or a 4g connection. The
 * 720p file goes to screens wider than 768px, the 540p file to the rest.
 * A visible pause/play button (aria-pressed = paused) controls it; it also
 * pauses whenever the hero is off screen. A visitor's pause lasts the session.
 *
 * Usage:
 *   <section class="home-hero" data-hero
 *     data-video-desktop="/…-720.mp4" data-video-mobile="/…-540.mp4">
 *     <div class="home-hero__media"><img class="home-hero__img" …></div>
 *     <button data-hero-toggle hidden>…</button></section>
 *   <script type="module" src="/js/app/hero-video.js"></script>  — no exports.
 * ========================================================================== */

const PAUSE_KEY = 'ird.heroVideo';
const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

function welcome() {
  if (reduce?.matches) return false;
  const conn = navigator.connection;
  if (!conn) return true;
  if (conn.saveData) return false;
  return !conn.effectiveType || conn.effectiveType === '4g';
}

function rememberedPause() {
  try { return sessionStorage.getItem(PAUSE_KEY) === 'paused'; } catch { return false; }
}

function rememberPause(paused) {
  try {
    if (paused) sessionStorage.setItem(PAUSE_KEY, 'paused');
    else sessionStorage.removeItem(PAUSE_KEY);
  } catch { /* storage unavailable: the choice lasts this page only */ }
}

function mount(hero) {
  const media = hero.querySelector('.home-hero__media');
  const poster = hero.querySelector('.home-hero__img');
  const toggle = hero.querySelector('[data-hero-toggle]');
  const wide = window.matchMedia('(min-width: 769px)').matches;
  const src = wide ? hero.dataset.videoDesktop : hero.dataset.videoMobile;
  if (!media || !toggle || !src) return;

  const video = document.createElement('video');
  video.className = 'home-hero__video';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.setAttribute('tabindex', '-1');
  video.disablePictureInPicture = true;
  video.preload = 'auto';
  if (poster?.currentSrc) video.poster = poster.currentSrc;
  video.src = src;

  let userPaused = rememberedPause();
  let onScreen = true;

  const setPressed = (paused) => {
    toggle.setAttribute('aria-pressed', String(paused));
  };

  const sync = () => {
    if (userPaused || !onScreen || reduce?.matches || document.hidden) {
      video.pause();
      return;
    }
    video.play().catch(() => { /* autoplay refused: the poster stays */ });
  };

  video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });
  video.addEventListener('error', () => {
    video.remove();
    toggle.hidden = true;
  }, { once: true });

  toggle.addEventListener('click', () => {
    userPaused = !userPaused;
    rememberPause(userPaused);
    setPressed(userPaused);
    sync();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    }, { threshold: 0.05 }).observe(hero);
  }
  document.addEventListener('visibilitychange', sync);
  reduce?.addEventListener?.('change', () => {
    if (reduce.matches) {
      video.remove();
      toggle.hidden = true;
    }
  });

  setPressed(userPaused);
  toggle.hidden = false;
  media.append(video);
  sync();
}

function init() {
  const hero = document.querySelector('.home-hero[data-hero]');
  if (!hero || !welcome()) return;
  // Idle first: the poster, fonts and CSS must never wait on the video.
  const start = () => mount(hero);
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 });
  else setTimeout(start, 1200);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
