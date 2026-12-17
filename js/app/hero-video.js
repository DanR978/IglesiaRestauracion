/* ============================================================================
 * /js/app/hero-video.js — the Sunday loop behind the homepage hero (D-042)
 * ----------------------------------------------------------------------------
 * The video fills the whole first screen. The poster <img> is always in the
 * HTML and is the LCP. The short silent loop is layered on top only when it is
 * welcome: motion allowed, no Save-Data, and either no Network Information API
 * (Safari/Firefox) or a 4g connection. The 720p file goes to screens wider
 * than 768px, the 540p file to the rest. It loops muted, and rests (paused)
 * while the hero is off screen or the tab is hidden. Reduced motion keeps the
 * poster only, and removes the loop if the preference changes mid-visit.
 *
 * Usage:
 *   <section class="home-hero" data-hero
 *     data-video-desktop="/…-720.mp4" data-video-mobile="/…-540.mp4">
 *     <div class="home-hero__media"><img class="home-hero__img" …></div> …</section>
 *   <script type="module" src="/js/app/hero-video.js"></script>  — no exports.
 * ========================================================================== */

const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

function welcome() {
  if (reduce?.matches) return false;
  const conn = navigator.connection;
  if (!conn) return true;
  if (conn.saveData) return false;
  return !conn.effectiveType || conn.effectiveType === '4g';
}

function mount(hero) {
  const media = hero.querySelector('.home-hero__media');
  const poster = hero.querySelector('.home-hero__img');
  const wide = window.matchMedia('(min-width: 769px)').matches;
  const src = wide ? hero.dataset.videoDesktop : hero.dataset.videoMobile;
  if (!media || !src) return;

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

  let onScreen = true;

  const sync = () => {
    if (!onScreen || reduce?.matches || document.hidden) {
      video.pause();
      return;
    }
    video.play().catch(() => { /* autoplay refused: the poster stays */ });
  };

  video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });
  video.addEventListener('error', () => video.remove(), { once: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    }, { threshold: 0.05 }).observe(hero);
  }
  document.addEventListener('visibilitychange', sync);
  reduce?.addEventListener?.('change', () => {
    if (reduce.matches) video.remove();
  });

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
