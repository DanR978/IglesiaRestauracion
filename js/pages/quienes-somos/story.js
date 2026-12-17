/* ============================================================================
 * /js/pages/quienes-somos/story.js — /quienes-somos/ (D-042)
 * ----------------------------------------------------------------------------
 * Gives the pastor photo its initials fallback: a photo that fails to load is
 * removed, uncovering the initials underneath (no inline onerror).
 * «¿Por qué Restauración?» is plain markup — nothing here animates it.
 *
 * Usage: <script type="module" src="/js/pages/quienes-somos/story.js"></script>
 * ========================================================================== */

function initPhotoFallback() {
  for (const img of document.querySelectorAll('img[data-fallback-img]')) {
    const drop = () => img.remove();
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) drop();
    else img.addEventListener('error', drop, { once: true });
  }
}

initPhotoFallback();
