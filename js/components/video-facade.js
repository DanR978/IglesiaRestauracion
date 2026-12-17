/* ============================================================================
 * /js/components/video-facade.js — YouTube videos that wait for consent (D-044)
 * ----------------------------------------------------------------------------
 * A YouTube player sets Google cookies, so pages show the video's thumbnail
 * and a play button instead. The player (youtube-nocookie.com) loads only
 * when the visitor presses play:
 *   • «Videos» already allowed (js/lib/consent.js) → it plays right away;
 *   • not yet → a short notice asks first: «Reproducir» allows videos on this
 *     device and plays; «Ver en YouTube» opens the video there instead.
 * The thumbnail is a plain image from YouTube's image server (no cookies).
 *
 * Usage:
 *   import { videoFacade } from '/js/components/video-facade.js';
 *   el.innerHTML = String(videoFacade({ id, title }));
 * One delegated listener (installed by this module) handles every facade.
 * ========================================================================== */
import { html } from '/js/utils/escape.js';

const YT_ID = /^[A-Za-z0-9_-]{6,20}$/;

/** The facade markup for one video (SafeHtml), or '' for an invalid id. */
export function videoFacade({ id, title = '' }) {
  if (!YT_ID.test(String(id ?? ''))) return '';
  return html`<div class="video-facade" data-video-facade data-id="${id}" data-title="${title}">
    <img class="video-facade__thumb" src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360">
    <button class="video-facade__play" type="button"><span class="video-facade__icon" aria-hidden="true"></span><span class="sr-only">Reproducir el video: ${title}</span></button>
    <div class="video-facade__ask" hidden>
      <p class="video-facade__ask-text">Este video se reproduce con YouTube, que guarda cookies en tu dispositivo.</p>
      <div class="video-facade__ask-actions">
        <button class="video-facade__ok" type="button">Reproducir</button>
        <a class="video-facade__out" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Ver en YouTube<span class="sr-only"> (se abre en una pestaña nueva)</span></a>
      </div>
    </div>
  </div>`;
}

function play(box) {
  const iframe = document.createElement('iframe');
  iframe.className = 'video-facade__frame';
  iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.id)}?autoplay=1&rel=0`;
  iframe.title = box.dataset.title || 'Video de YouTube';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.allowFullscreen = true;
  box.replaceChildren(iframe);
  box.classList.add('is-playing');
  iframe.focus();
}

document.addEventListener('click', (e) => {
  const box = e.target.closest?.('[data-video-facade]');
  if (!box || box.classList.contains('is-playing')) return;
  const consent = window.IRDConsent;
  if (e.target.closest('.video-facade__play')) {
    if (consent?.has('media')) {
      play(box);
      return;
    }
    const ask = box.querySelector('.video-facade__ask');
    ask.hidden = false;
    ask.querySelector('.video-facade__ok').focus();
  } else if (e.target.closest('.video-facade__ok')) {
    consent?.set({ analytics: consent.has('analytics'), media: true });
    play(box);
  }
});
