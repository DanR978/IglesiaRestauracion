/* ============================================================================
 * /js/pages/visitanos/index.js — the visit page's interactions (D-042)
 * ----------------------------------------------------------------------------
 * 1. «Copiar dirección»: copies the church's address to the clipboard and says
 *    so in the polite live region beside the button ([data-copy-status]).
 *    Where the async Clipboard API is missing (insecure context, older
 *    browsers) it falls back to a hidden textarea + execCommand.
 * 2. In-page links («Qué esperar») are written as /visitanos/#id because
 *    <base href="/"> sends a bare #id to the home page; this keeps any query
 *    string (?fbclid=…) so following one scrolls instead of reloading.
 * «Cómo llegar» (#getDirections) is wired by js/app/ui.js and the Sunday
 * countdown by js/components/countdown.js.
 *
 * Usage: <script type="module" src="/js/pages/visitanos/index.js"></script>
 * ========================================================================== */

const STATUS_MS = 4000;

function keepInPageLinks() {
  for (const a of document.querySelectorAll('main a[href*="#"]')) {
    if (a.pathname === location.pathname && document.getElementById(a.hash.slice(1))) {
      a.href = `${location.pathname}${location.search}${a.hash}`;
    }
  }
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

function initCopyAddress() {
  const button = document.querySelector('[data-copy-address]');
  const status = document.querySelector('[data-copy-status]');
  if (!button || !status) return;
  let timer = 0;
  button.addEventListener('click', async () => {
    const text = button.dataset.copyAddress;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = legacyCopy(text);
    }
    if (!ok) console.warn('[visitanos] copy address: clipboard unavailable');
    status.classList.toggle('is-error', !ok);
    status.textContent = ok ? 'Copiada' : 'No se pudo copiar. Selecciona la dirección y cópiala a mano.';
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, ok ? STATUS_MS : STATUS_MS * 2);
  });
}

function init() {
  keepInPageLinks();
  initCopyAddress();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
