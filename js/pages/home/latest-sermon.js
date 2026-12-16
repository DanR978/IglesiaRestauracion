import { esc } from '/js/utils/escape.js';
// js/pages/home/latest-sermon.js
// Fetches and displays the most recent video from the channel on the homepage.

import { YT_API_KEY, YT_CHANNEL_HANDLE } from '/js/lib/supabase.js';

const YT_API = 'https://www.googleapis.com/youtube/v3';



// ── Resolve channel ID from handle ──────────────────────────────────────────
async function resolveChannelId() {
  // Try forHandle first
  try {
    const handle = YT_CHANNEL_HANDLE.replace('@', '');
    const res = await fetch(
      `${YT_API}/channels?part=id,contentDetails&forHandle=${encodeURIComponent(handle)}&key=${YT_API_KEY}`
    );
    const data = await res.json();
    if (data.items?.[0]) {
      return {
        channelId: data.items[0].id,
        uploadsPlaylistId: data.items[0].contentDetails?.relatedPlaylists?.uploads || '',
      };
    }
  } catch (err) {
    console.warn('[latest-sermon] forHandle lookup failed:', err);
  }

  // Fallback: search
  try {
    const res = await fetch(
      `${YT_API}/search?part=snippet&type=channel&q=${encodeURIComponent(YT_CHANNEL_HANDLE)}&key=${YT_API_KEY}`
    );
    const data = await res.json();
    const channelId = data.items?.[0]?.snippet?.channelId;
    if (channelId) {
      // Now get the uploads playlist
      const chRes = await fetch(
        `${YT_API}/channels?part=contentDetails&id=${channelId}&key=${YT_API_KEY}`
      );
      const chData = await chRes.json();
      return {
        channelId,
        uploadsPlaylistId: chData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads || '',
      };
    }
  } catch (err) {
    console.warn('[latest-sermon] search fallback failed:', err);
  }

  return { channelId: '', uploadsPlaylistId: '' };
}

/** Map an ISO-8601 duration (PT1H2M3S / PT45S) to total seconds. */
function durationSeconds(iso) {
  if (!iso) return 0;
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  return (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
}

// ── Fetch latest video from uploads playlist ────────────────────────────────
// Shorts are excluded by using YouTube's per-channel "long-form videos only"
// system playlist: replace the UU prefix on the uploads playlist with UULF.
// If that playlist returns nothing (rare), fall back to the regular uploads
// playlist and skip any item whose duration is ≤ 60 s.
async function fetchLatestVideo(uploadsPlaylistId) {
  const longFormId = uploadsPlaylistId.replace(/^UU/, 'UULF');

  async function pickFromPlaylist(playlistId, skipShorts = false) {
    const res = await fetch(
      `${YT_API}/playlistItems?part=snippet,contentDetails&playlistId=${playlistId}&maxResults=${skipShorts ? 10 : 1}&key=${YT_API_KEY}`
    );
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    const items = data.items || [];
    if (!items.length) return null;

    if (!skipShorts) return items[0];

    // Defensive: query durations and pick first non-Short
    const ids = items.map(i => i.contentDetails.videoId).join(',');
    const dRes = await fetch(`${YT_API}/videos?part=contentDetails&id=${ids}&key=${YT_API_KEY}`);
    const dData = await dRes.json();
    const longIds = new Set(
      (dData.items || [])
        .filter(v => durationSeconds(v.contentDetails?.duration) > 60)
        .map(v => v.id),
    );
    return items.find(i => longIds.has(i.contentDetails.videoId)) || null;
  }

  // 1) Try the long-form-only system playlist (no Shorts by design)
  let item = null;
  try {
    item = await pickFromPlaylist(longFormId, false);
  } catch (_) { /* UULF can 404 on small channels — fall through */ }

  // 2) Fallback: full uploads + duration filter
  if (!item) item = await pickFromPlaylist(uploadsPlaylistId, true);

  if (!item) return null;

  return {
    videoId:     item.contentDetails.videoId,
    title:       item.snippet.title,
    description: item.snippet.description || '',
    thumbnail:   item.snippet.thumbnails?.maxres?.url
              || item.snippet.thumbnails?.standard?.url
              || item.snippet.thumbnails?.high?.url || '',
    publishedAt: item.snippet.publishedAt,
  };
}

// ── Date formatter ──────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('es', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

// ── Render ──────────────────────────────────────────────────────────────────
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 4.5v15L19.5 12z"/></svg>';
const SERMONS_LINK = '<a href="/sermones/">Ver todos los mensajes</a>';

function playerUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
}

function mountPlayer(playerEl, video) {
  const frame = document.createElement('div');
  frame.className = 'media media--wide hm-sermon__frame';
  const iframe = document.createElement('iframe');
  iframe.src = playerUrl(video.videoId);
  iframe.title = video.title || 'Último mensaje';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.append(iframe);
  playerEl.replaceChildren(frame);
  iframe.focus();
}

function renderLatestSermon(video) {
  const playerEl = document.getElementById('latestSermonPlayer');
  const infoEl   = document.getElementById('latestSermonInfo');

  if (!playerEl || !infoEl) return;

  if (!video) {
    playerEl.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-video" aria-hidden="true"></i>
        <p>Pronto publicaremos el próximo mensaje. Mientras tanto, ${SERMONS_LINK}.</p>
      </div>`;
    infoEl.innerHTML = '';
    return;
  }

  const thumb = video.thumbnail
    || `https://i.ytimg.com/vi/${encodeURIComponent(video.videoId)}/hqdefault.jpg`;

  playerEl.innerHTML = `
    <button type="button" class="lite-video" aria-label="${esc(`Reproducir: ${video.title}`)}">
      <img src="${esc(thumb)}" alt="" width="1280" height="720" loading="lazy" decoding="async">
      <span class="lite-video__play"><span>${PLAY_ICON}</span></span>
    </button>`;
  playerEl.querySelector('.lite-video')
    ?.addEventListener('click', () => mountPlayer(playerEl, video), { once: true });

  const desc = video.description.split(/\n\s*\n/)[0].trim();
  infoEl.innerHTML = `
    <p class="hm-sermon__title">${esc(video.title)}</p>
    <p class="hm-sermon__date">${esc(fmtDate(video.publishedAt))}</p>
    ${desc
      ? `<p class="hm-sermon__desc">${esc(desc.slice(0, 180))}${desc.length > 180 ? '…' : ''}</p>`
      : ''}
  `;
}

function renderError() {
  const playerEl = document.getElementById('latestSermonPlayer');
  if (playerEl) {
    playerEl.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
        <p>No pudimos cargar el último mensaje. Inténtalo más tarde o ${SERMONS_LINK}.</p>
      </div>`;
  }
}

// ── Boot ────────────────────────────────────────────────────────────────────
export async function initLatestSermon() {
  if (!document.getElementById('latestSermonPlayer')) return;

  if (!YT_API_KEY) {
    console.warn('[latest-sermon] YouTube API key is not configured');
    renderError();
    return;
  }

  try {
    const { uploadsPlaylistId } = await resolveChannelId();

    if (!uploadsPlaylistId) {
      console.warn('[latest-sermon] channel not found');
      renderError();
      return;
    }

    const video = await fetchLatestVideo(uploadsPlaylistId);
    renderLatestSermon(video);
  } catch (err) {
    console.warn('[latest-sermon]', err?.message ?? err);
    renderError();
  }
}

// Auto-init when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLatestSermon);
} else {
  initLatestSermon();
}
