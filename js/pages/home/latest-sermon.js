/* ============================================================================
 * /js/pages/home/latest-sermon.js — «El último mensaje» on the homepage (D-042)
 * ----------------------------------------------------------------------------
 * Reads the channel's newest long-form video from the YouTube Data API and
 * shows it as one large poster button; pressing it swaps in the
 * youtube-nocookie player. The one YouTube link is the channel's, static in
 * the HTML. If the API fails or there is nothing yet, the player steps aside
 * and only that link stays.
 * Titles written in Title Case are set in sentence case when that is safe:
 * names of God, Bible books and people, places, holidays and acronyms keep
 * their capitals. A Bible reference found in the title or description is
 * shown as the passage.
 *
 * Usage (index.html):
 *   <div id="latestSermonInfo"></div>  <div id="latestSermonPlayer">…loading…</div>
 *   <a id="latestSermonAll">…</a>
 *   <script type="module" src="/js/pages/home/latest-sermon.js"></script>
 *   Export: initLatestSermon() (runs on its own when the module loads).
 * ========================================================================== */
import { esc } from '/js/utils/escape.js';
import { YT_API_KEY, YT_CHANNEL_HANDLE } from '/js/lib/supabase.js';

const YT_API = 'https://www.googleapis.com/youtube/v3';

const BOOKS = [
  'Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut', 'Samuel', 'Reyes',
  'Crónicas', 'Esdras', 'Nehemías', 'Ester', 'Job', 'Salmos', 'Salmo', 'Proverbios', 'Eclesiastés', 'Cantares',
  'Isaías', 'Jeremías', 'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas', 'Joel', 'Amós', 'Abdías', 'Jonás',
  'Miqueas', 'Nahúm', 'Habacuc', 'Sofonías', 'Hageo', 'Zacarías', 'Malaquías', 'Mateo', 'Marcos', 'Lucas',
  'Juan', 'Hechos', 'Romanos', 'Corintios', 'Gálatas', 'Efesios', 'Filipenses', 'Colosenses',
  'Tesalonicenses', 'Timoteo', 'Tito', 'Filemón', 'Hebreos', 'Santiago', 'Pedro', 'Judas', 'Apocalipsis',
];

// Words that keep their capital when a Title Case title is set in sentence case.
const KEEP = new Set([
  'dios', 'jesús', 'jesus', 'jesucristo', 'cristo', 'señor', 'espíritu', 'emanuel', 'mesías', 'biblia',
  'abraham', 'isaac', 'jacob', 'josé', 'moisés', 'david', 'salomón', 'elías', 'eliseo', 'pablo', 'maría',
  'marta', 'lázaro', 'noé', 'gedeón', 'sansón', 'saúl', 'caleb', 'zaqueo', 'nicodemo', 'bernabé', 'esteban',
  'felipe', 'tomás', 'israel', 'jerusalén', 'belén', 'egipto', 'galilea', 'nazaret', 'sion', 'sión',
  'lexington', 'kentucky', 'navidad', 'pascua', 'pentecostés', 'adviento',
  ...BOOKS.map((b) => b.toLocaleLowerCase('es')),
]);

const PASSAGE = new RegExp(`(?:^|[^\\p{L}])((?:[123]\\s?)?(?:${BOOKS.join('|')})\\s+\\d{1,3}(?::\\d{1,3}(?:[-–]\\d{1,3})?)?)`, 'u');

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

// ── Words ───────────────────────────────────────────────────────────────────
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

const hasLetters = (w) => /\p{L}{3,}/u.test(w);
const startsUpper = (w) => /^[^\p{L}]*\p{Lu}/u.test(w);

/** "Fe A Prueba De Crisis" → "Fe a prueba de crisis"; anything else as written. */
function sentenceCase(title) {
  const text = String(title || '').replace(/\s+/g, ' ').trim();
  const words = text.split(' ');
  const long = words.filter(hasLetters);
  if (words.length < 3 || text === text.toLocaleUpperCase('es')) return text;
  if (long.filter(startsUpper).length < long.length * 0.8) return text;

  let start = true;
  let prev = '';
  return words.map((w) => {
    const core = w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
    const key = core.toLocaleLowerCase('es');
    const keep = start
      || /^[¿¡]/.test(w)
      || /\d/.test(core)
      || (core.length > 1 && core === core.toLocaleUpperCase('es'))
      || KEEP.has(key)
      || (key === 'santo' && prev === 'espíritu');
    start = /[.!?]["»”)]*$/.test(w);
    prev = key;
    return keep ? w : w.toLocaleLowerCase('es');
  }).join(' ');
}

function passageOf(video) {
  const m = `${video.title}\n${video.description}`.match(PASSAGE);
  return m ? m[1].replace(/\s+/g, ' ') : '';
}

// ── Render ──────────────────────────────────────────────────────────────────
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 4.5v15L19.5 12z"/></svg>';

function playerUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
}

function mountPlayer(playerEl, video, title) {
  const frame = document.createElement('div');
  frame.className = 'media media--wide hm-sermon__frame';
  const iframe = document.createElement('iframe');
  iframe.src = playerUrl(video.videoId);
  iframe.title = title || 'Último mensaje';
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
    renderChannelOnly('Pronto publicaremos el próximo mensaje. Mientras tanto, visita nuestro canal.');
    return;
  }

  const title = sentenceCase(video.title);
  const meta = [passageOf(video), fmtDate(video.publishedAt)].filter(Boolean).join(', ');
  infoEl.innerHTML = `
    <h3 class="hm-sermon__title">${esc(title)}</h3>
    ${meta ? `<p class="hm-sermon__meta">${esc(meta)}</p>` : ''}`;

  const thumb = video.thumbnail
    || `https://i.ytimg.com/vi/${encodeURIComponent(video.videoId)}/hqdefault.jpg`;
  playerEl.innerHTML = `
    <button type="button" class="lite-video hm-sermon__lite" aria-label="${esc(`Reproducir: ${title}`)}">
      <img src="${esc(thumb)}" alt="" width="1280" height="720" loading="lazy" decoding="async">
      <span class="lite-video__play"><span>${PLAY_ICON}</span></span>
    </button>`;
  playerEl.querySelector('.lite-video')
    ?.addEventListener('click', () => mountPlayer(playerEl, video, title), { once: true });
}

// No message to show: no player, only the channel (static in the HTML).
function renderChannelOnly(line) {
  const playerEl = document.getElementById('latestSermonPlayer');
  const infoEl = document.getElementById('latestSermonInfo');
  playerEl?.replaceChildren();
  if (playerEl) playerEl.hidden = true;
  document.querySelector('[data-sermon-wave]')?.setAttribute('hidden', '');
  const all = document.getElementById('latestSermonAll');
  if (all) all.hidden = true;
  if (infoEl) infoEl.innerHTML = `<p class="hm-sermon__meta">${esc(line)}</p>`;
}

function renderError() {
  renderChannelOnly('No pudimos cargar el último mensaje. Encuéntralo en nuestro canal de YouTube.');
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

    renderLatestSermon(await fetchLatestVideo(uploadsPlaylistId));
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
