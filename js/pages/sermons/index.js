import { esc } from '/js/utils/escape.js';
// js/pages/sermons/index.js
// ─────────────────────────────────────────────────────────────────────────────
// Sermons page — SPA-style: playlists grid ↔ video list (no page navigation).
//
// YouTube API key goes in .env as VITE_YOUTUBE_API_KEY
// Or set it in the DEFAULTS inside js/lib/supabase.js
// ─────────────────────────────────────────────────────────────────────────────

import { YT_API_KEY, YT_CHANNEL_HANDLE } from '/js/lib/supabase.js';
import { $ } from '/js/utils/dom.js';
import { SOCIALS } from '/js/lib/church.js';

const YT_API = 'https://www.googleapis.com/youtube/v3';

// ── State ───────────────────────────────────────────────────────────────────
let _channelId  = '';
let _playlists  = [];
let _currentView = 'grid';  // 'grid' | 'videos'

// ── YouTube API helpers ─────────────────────────────────────────────────────

async function resolveChannelId() {
  if (_channelId) return _channelId;

  // Try channels.list with forHandle (YouTube Data API v3)
  try {
    const res = await fetch(
      `${YT_API}/channels?part=id&forHandle=${encodeURIComponent(YT_CHANNEL_HANDLE.replace('@', ''))}&key=${YT_API_KEY}`
    );
    const data = await res.json();
    if (data.items?.[0]?.id) {
      _channelId = data.items[0].id;
      return _channelId;
    }
  } catch {}

  // Fallback: search for the channel
  try {
    const res = await fetch(
      `${YT_API}/search?part=snippet&type=channel&q=${encodeURIComponent(YT_CHANNEL_HANDLE)}&key=${YT_API_KEY}`
    );
    const data = await res.json();
    _channelId = data.items?.[0]?.snippet?.channelId || '';
  } catch {}

  return _channelId;
}

async function fetchPlaylists() {
  const channelId = await resolveChannelId();
  if (!channelId) throw new Error('No se pudo encontrar el canal de YouTube');

  const all = [];
  let pageToken = '';

  do {
    const url = `${YT_API}/playlists?part=snippet,contentDetails&channelId=${channelId}&maxResults=50&key=${YT_API_KEY}${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    all.push(...(data.items || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return all.map(p => ({
    id: p.id,
    title: p.snippet.title,
    description: p.snippet.description || '',
    thumbnail: p.snippet.thumbnails?.high?.url || '',
    videoCount: p.contentDetails.itemCount,
    publishedAt: p.snippet.publishedAt,
  }))
  .filter(p => p.videoCount > 0 || p.title.includes('Coming Soon'))
}

/** ISO-8601 duration → total seconds. */
function durationSeconds(iso) {
  if (!iso) return 0;
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  return (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
}

/** Batch-fetch durations for the given video IDs; returns Set of IDs that are Shorts (≤60s). */
async function fetchShortIds(videoIds) {
  if (!videoIds.length) return new Set();
  const shorts = new Set();
  // videos.list?id= accepts up to 50 comma-separated IDs per call
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50).join(',');
    try {
      const res = await fetch(`${YT_API}/videos?part=contentDetails&id=${chunk}&key=${YT_API_KEY}`);
      const data = await res.json();
      (data.items || []).forEach(v => {
        if (durationSeconds(v.contentDetails?.duration) <= 60) shorts.add(v.id);
      });
    } catch { /* swallow — better to show maybe-shorts than to error the page */ }
  }
  return shorts;
}

async function fetchPlaylistVideos(playlistId) {
  const all = [];
  let pageToken = '';

  do {
    const url = `${YT_API}/playlistItems?part=snippet,contentDetails&playlistId=${playlistId}&maxResults=50&key=${YT_API_KEY}${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    all.push(...(data.items || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  const videos = all
    .map(v => ({
      videoId:     v.contentDetails.videoId,
      title:       v.snippet.title,
      description: v.snippet.description || '',
      thumbnail:   v.snippet.thumbnails?.high?.url || v.snippet.thumbnails?.medium?.url || v.snippet.thumbnails?.default?.url || '',
      publishedAt: v.snippet.publishedAt,
      position:    v.snippet.position,
    }))
    .filter(v => v.title !== 'Private video' && v.title !== 'Deleted video');

  // Defensive: drop Shorts if a pastor added one to the playlist
  const shortIds = await fetchShortIds(videos.map(v => v.videoId));
  return videos.filter(v => !shortIds.has(v.videoId));
}

// ── Date formatter ──────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('es', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch { return ''; }
}

const CHANNEL_URL = SOCIALS.youtube;

/** Bring the series section (not the tall page hero) into view after a view swap. */
function scrollToLibrary() {
  const section = $('sermonContent');
  if (!section) return;
  const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
}

// ── Render: playlist grid ───────────────────────────────────────────────────
function renderPlaylistGrid(container) {
  _currentView = 'grid';
  const back = $('sermonBack');
  if (back) back.innerHTML = '';

  const title = $('sermonPageTitle');
  if (title) title.textContent = 'Sermones';

  if (!_playlists.length) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-video-slash" aria-hidden="true"></i>
        <p>Aún no hay series publicadas aquí. Mientras tanto, puedes ver los mensajes en <a href="${CHANNEL_URL}" target="_blank" rel="noopener">nuestro canal de YouTube</a>.</p>
      </div>`;
    return;
  }

  const PLAY_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`;

  container.innerHTML = `
    <div class="sermon-grid">
      ${_playlists.map(p => `
        <button type="button" class="sermon-card" data-playlist-id="${esc(p.id)}">
          <span class="sermon-card__thumb">
            <img src="${esc(p.thumbnail)}" alt="" width="480" height="360" loading="lazy" decoding="async">
            <span class="sermon-card__play">${PLAY_ICON}</span>
          </span>
          <span class="sermon-card__body">
            <span class="sermon-card__title">${esc(p.title)}</span>
            <span class="sermon-card__count">${esc(p.videoCount)} ${Number(p.videoCount) === 1 ? 'mensaje' : 'mensajes'}</span>
          </span>
        </button>`).join('')}
    </div>`;

  // Wire clicks
  container.querySelectorAll('[data-playlist-id]').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.playlistId;
      const pl = _playlists.find(p => p.id === id);
      scrollToLibrary();
      showPlaylistVideos(id, pl?.title || 'Mensajes').then(() => {
        scrollToLibrary();
        container.querySelector('#sermonBackBtn')?.focus({ preventScroll: true });
      });
    });
  });
}

// ── Render: videos in a playlist ────────────────────────────────────────────
async function showPlaylistVideos(playlistId, playlistTitle) {
  _currentView = 'videos';
  const container = $('sermonContent');

  // Update page title
  const title = $('sermonPageTitle');
  if (title) title.textContent = playlistTitle;

  // Loading state
  container.innerHTML = `<div class="loading"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Cargando mensajes...</div>`;

  const BACK_BTN = `
          <button type="button" class="ird-btn ird-btn--link sermon-back" id="sermonBackBtn">
            <i class="fas fa-arrow-left" aria-hidden="true"></i>
            Todas las series
          </button>`;
  const wireBack = () => $('sermonBackBtn')?.addEventListener('click', () => {
    renderPlaylistGrid(container);
    scrollToLibrary();
    container.querySelector('.sermon-card')?.focus({ preventScroll: true });
  });

  try {
    const videos = await fetchPlaylistVideos(playlistId);

    if (!videos.length) {
      container.innerHTML = `
        <div class="sermon-header-row">${BACK_BTN}</div>
        <div class="empty-state">
          <i class="fas fa-video-slash" aria-hidden="true"></i>
          <p>Esta serie todavía no tiene mensajes. Vuelve a todas las series para elegir otra.</p>
        </div>`;
      wireBack();
      return;
    }

    // Start with first video playing
    let activeId = videos[0].videoId;

    function renderVideoView() {
      const activeVideo = videos.find(v => v.videoId === activeId) || videos[0];

      container.innerHTML = `
        <div class="sermon-header-row">${BACK_BTN}
          <h2 class="sermon-header__title">
            ${esc(playlistTitle)}
            <span class="sermon-header__count">${videos.length} ${videos.length === 1 ? 'mensaje' : 'mensajes'}</span>
          </h2>
        </div>

        <div class="sermon-stage">
          <div class="sermon-player">
            <div class="sermon-player__frame offset-frame">
              <iframe
                title="${esc(activeVideo.title)}"
                src="https://www.youtube.com/embed/${encodeURIComponent(activeVideo.videoId)}?autoplay=1&rel=0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen loading="lazy"></iframe>
            </div>

            <div class="sermon-player__content">
              <h3 class="sermon-player__title">${esc(activeVideo.title)}</h3>
              <p class="sermon-player__meta">${esc(fmtDate(activeVideo.publishedAt))}</p>
              ${activeVideo.description ? `<p class="sermon-player__desc">${esc(activeVideo.description.slice(0, 400))}</p>` : ''}
            </div>
          </div>

          <ol class="sermon-video-list" aria-label="Mensajes de la serie">
            ${videos.map(v => `
              <li>
                <button type="button" class="sermon-video${v.videoId === activeId ? ' sermon-video--active' : ''}"
                    data-vid="${esc(v.videoId)}"${v.videoId === activeId ? ' aria-current="true"' : ''}>
                  <span class="sermon-video__thumb">
                    <img src="${esc(v.thumbnail)}" alt="" width="480" height="360" loading="lazy" decoding="async">
                  </span>
                  <span class="sermon-video__info">
                    <span class="sermon-video__title">${esc(v.title)}</span>
                    <span class="sermon-video__meta">${esc(fmtDate(v.publishedAt))}</span>
                  </span>
                </button>
              </li>
            `).join('')}
          </ol>
        </div>
      `;

      // Wire video clicks
      container.querySelectorAll('[data-vid]').forEach(el => {
        el.addEventListener('click', () => {
          activeId = el.dataset.vid;
          renderVideoView();
          scrollToLibrary();
          container.querySelector('.sermon-player__frame iframe')?.focus({ preventScroll: true });
        });
      });

      wireBack();
    }

    renderVideoView();

  } catch (err) {
    container.innerHTML = `
      <div class="sermon-header-row">${BACK_BTN}</div>
      <div class="empty-state">
        <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
        <p>No pudimos cargar esta serie (${esc(err.message)}). Inténtalo de nuevo en un momento o mírala en <a href="${CHANNEL_URL}" target="_blank" rel="noopener">nuestro canal de YouTube</a>.</p>
      </div>`;
    wireBack();
  }
}

// ── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const container = $('sermonContent');
  if (!container) return;

  // No API key in this build: point visitors at the channel instead.
  if (!YT_API_KEY || YT_API_KEY === 'your-youtube-api-key-here') {
    console.warn('[sermones] YouTube API key missing (VITE_YOUTUBE_API_KEY).');
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-video-slash" aria-hidden="true"></i>
        <p>Los mensajes no se pueden mostrar aquí por ahora. Puedes verlos en <a href="${CHANNEL_URL}" target="_blank" rel="noopener">nuestro canal de YouTube</a>.</p>
      </div>`;
    return;
  }

  // Load playlists
  container.innerHTML = `<div class="loading"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Cargando series...</div>`;

  try {
    _playlists = await fetchPlaylists();
    renderPlaylistGrid(container);
  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
        <p>No pudimos cargar las series (${esc(err.message)}). Inténtalo de nuevo en un momento o visita <a href="${CHANNEL_URL}" target="_blank" rel="noopener">nuestro canal de YouTube</a>.</p>
      </div>`;
  }
});
