import { esc } from '/js/utils/escape.js';
// js/pages/home/latest-gallery.js
// ─────────────────────────────────────────────────────────────────────────────
// Homepage "Galería" teaser: the most recent album as an editorial split —
// one large cover on the left; on the right the album's name, date and photo
// count, four supporting thumbnails and a link into the album.
// Renders into #homeGallery (loading markup ships in the HTML). No album or no
// photos → an empty note that points to the full gallery. js/lib/gallery.js
// reads never throw (they log and return []), so a failed read lands there too.
// ─────────────────────────────────────────────────────────────────────────────

import {
  fetchAlbums, fetchPhotos, formatEventDate, EVENT_TYPE_LABEL,
} from '/js/lib/gallery.js';

const THUMB_COUNT = 4;     // supporting thumbnails shown beside the feature

function albumUrl(a) {
  return a.slug
    ? `/galeria/album/?slug=${encodeURIComponent(a.slug)}`
    : `/galeria/album/?id=${encodeURIComponent(a.id)}`;
}

function pickSrc(photo) {
  return photo?.webp_url || photo?.public_url || photo?.thumbnail_url || '';
}

function thumbSrc(photo) {
  return photo?.thumbnail_url || pickSrc(photo);
}

function render(root, album, photos) {
  const href      = albumUrl(album);
  const total     = album.photo_count ?? photos.length;
  const dateLabel = album.event_date ? formatEventDate(album.event_date) : `Año ${album.year}`;
  const typeLabel = album.event_type ? (EVENT_TYPE_LABEL[album.event_type] || '') : '';

  const feature  = photos[0];
  const sidekick = photos.slice(1, 1 + THUMB_COUNT);
  const extra    = Math.max(0, total - 1 - sidekick.length);

  root.innerHTML = `
    <div class="hg-spread">
      <a class="hg-feature" href="${href}" aria-label="Ver el álbum ${esc(album.title)}">
        <img src="${esc(pickSrc(feature))}" alt="" width="1200" height="800" loading="lazy" decoding="async">
      </a>

      <div class="hg-side">
        <p class="hg-side__label">Álbum más reciente</p>
        <h3 class="hg-side__title"><a href="${href}">${esc(album.title)}</a></h3>
        <p class="hg-side__meta">${esc(dateLabel)}</p>
        <p class="hg-side__meta">${total} ${total === 1 ? 'foto' : 'fotos'}${typeLabel ? `, ${esc(typeLabel.toLowerCase())}` : ''}</p>

        ${sidekick.length ? `
          <ul class="hg-side__strip">
            ${sidekick.map((p, i) => `
              <li><a class="hg-thumb" href="${href}" tabindex="-1" aria-hidden="true">
                <img src="${esc(thumbSrc(p))}" alt="" width="300" height="300" loading="lazy" decoding="async">
                ${(i === sidekick.length - 1 && extra > 0)
                    ? `<span class="hg-thumb__more">+${extra}</span>`
                    : ''}
              </a></li>
            `).join('')}
          </ul>` : ''}

        <a class="ird-btn ird-btn--link hg-side__more" href="${href}">Ver el álbum completo</a>
      </div>
    </div>`;
}

function renderEmpty(root) {
  root.innerHTML = `
    <div class="empty-state">
      <i class="fas fa-images" aria-hidden="true"></i>
      <p>Pronto compartiremos las fotos de nuestro próximo encuentro. Mientras tanto, <a href="/galeria/">visita la galería</a>.</p>
    </div>`;
}

async function initHomeGallery() {
  const root = document.getElementById('homeGallery');
  if (!root) return;
  try {
    const albums = await fetchAlbums();
    const album  = albums[0];
    if (!album) { renderEmpty(root); return; }

    const photos = await fetchPhotos(album.id);
    if (!photos.length) { renderEmpty(root); return; }

    render(root, album, photos);
  } catch (e) {
    console.warn('[home-gallery]', e?.message ?? e);
    renderEmpty(root);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHomeGallery);
} else {
  initHomeGallery();
}
