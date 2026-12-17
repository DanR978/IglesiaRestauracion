/* ============================================================================
 * /js/lib/consent.js — cookie consent for the public site
 * ----------------------------------------------------------------------------
 * Nothing that sets third-party cookies runs until the visitor says yes:
 *   analytics → Google Analytics (loaded by js/lib/metrics.js)
 *   media     → YouTube players (loaded by js/components/video-facade.js)
 * The choice lives on this device (localStorage 'ird.consent') and is asked
 * again when POLICY changes. Necessary storage (this choice, the season-sky
 * switch) needs no consent, and the first-party visit counter in metrics.js
 * sets no cookie, so it runs either way. /cookies/ lists all of it.
 *
 * window.IRDConsent:
 *   has('analytics' | 'media') → boolean
 *   set({ analytics, media })  → saves, hides the banner, fires 'ird:consent'
 *   open()                     → the preferences dialog
 * Any [data-consent-open] element opens the dialog (the footer link).
 * Pages that load nothing needing consent (data-no-ga pages: the event and
 * registration pages, 404) add data-no-banner to the tag: no banner there,
 * though the footer link still opens the dialog.
 *
 * Usage: <script defer src="/js/lib/consent.js"></script>, before metrics.js
 * (build-heads.mjs puts both in every public <head>).
 * ========================================================================== */
(function () {
  if (window.IRDConsent) return;

  var KEY = 'ird.consent';
  // Bump when /cookies/ adds a service, so everyone is asked again.
  var POLICY = 1;

  function read() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      return saved && saved.policy === POLICY ? saved : null;
    } catch (_) { return null; }
  }

  var tag = document.currentScript;
  var noBanner = !!(tag && tag.hasAttribute('data-no-banner'));
  var state = read();
  var banner = null;
  var dialog = null;
  var opener = null;

  function has(category) { return !!(state && state[category] === true); }

  function set(choice) {
    state = { policy: POLICY, analytics: !!choice.analytics, media: !!choice.media, at: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* private mode: applies to this page only */ }
    if (banner) { banner.remove(); banner = null; }
    document.dispatchEvent(new CustomEvent('ird:consent', { detail: { analytics: state.analytics, media: state.media } }));
  }

  function showBanner() {
    if (banner || state || noBanner) return;
    banner = document.createElement('section');
    banner.className = 'consent';
    banner.setAttribute('aria-labelledby', 'consentTitle');
    banner.innerHTML =
      '<h2 class="consent__title" id="consentTitle">Tu privacidad</h2>' +
      '<p class="consent__text">Con tu permiso usamos Google Analytics para saber qué páginas ayudan a la gente, ' +
      'y YouTube para ver los sermones aquí. Los dos guardan cookies y no se cargan hasta que aceptes. ' +
      '<a href="/cookies/">Política de cookies</a></p>' +
      '<div class="consent__actions">' +
      '<button type="button" class="consent__btn consent__btn--fill" data-consent-choice="all">Aceptar</button>' +
      '<button type="button" class="consent__btn consent__btn--fill" data-consent-choice="none">Rechazar</button>' +
      '<button type="button" class="consent__btn consent__btn--text" data-consent-open>Elegir cuáles</button>' +
      '</div>';
    document.body.appendChild(banner);
  }

  function item(id, name, label, help) {
    return '<div class="consent-prefs__item">' +
      '<input type="checkbox" id="' + id + '" name="' + name + '" aria-describedby="' + id + 'Help">' +
      '<label for="' + id + '">' + label + '</label>' +
      '<p class="consent-prefs__help" id="' + id + 'Help">' + help + '</p>' +
      '</div>';
  }

  function buildDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'consent-prefs';
    dialog.setAttribute('aria-labelledby', 'consentPrefsTitle');
    dialog.innerHTML =
      '<form method="dialog" class="consent-prefs__form">' +
      '<h2 class="consent-prefs__title" id="consentPrefsTitle">Preferencias de cookies</h2>' +
      '<p class="consent-prefs__lead">Elige qué servicios pueden guardar cookies en este dispositivo. ' +
      'Puedes cambiarlo cuando quieras desde el pie de cada página.</p>' +
      '<fieldset class="consent-prefs__list"><legend class="sr-only">Servicios</legend>' +
      '<div class="consent-prefs__item">' +
      '<input type="checkbox" id="consentNecessary" checked disabled aria-describedby="consentNecessaryHelp">' +
      '<label for="consentNecessary">Necesarias</label>' +
      '<p class="consent-prefs__help" id="consentNecessaryHelp">Guardan esta elección y el ajuste de la animación de temporada. Siempre activas.</p>' +
      '</div>' +
      item('consentAnalytics', 'analytics', 'Analítica', 'Google Analytics: cuántas personas visitan cada página y desde dónde llegaron.') +
      item('consentMedia', 'media', 'Videos', 'YouTube: reproducir los sermones y las transmisiones dentro de esta página.') +
      '</fieldset>' +
      '<div class="consent-prefs__actions">' +
      '<button type="submit" value="save" class="consent__btn consent__btn--fill">Guardar</button>' +
      '<button type="button" class="consent__btn" data-consent-choice="all">Aceptar todo</button>' +
      '<button type="button" class="consent__btn" data-consent-choice="none">Rechazar todo</button>' +
      '</div>' +
      '</form>';
    dialog.addEventListener('close', function () {
      if (dialog.returnValue === 'save') {
        set({
          analytics: dialog.querySelector('#consentAnalytics').checked,
          media: dialog.querySelector('#consentMedia').checked,
        });
      }
      dialog.returnValue = '';
      if (opener && document.contains(opener)) opener.focus();
      opener = null;
    });
    document.body.appendChild(dialog);
  }

  function open(from) {
    if (!dialog) buildDialog();
    opener = from || document.activeElement;
    dialog.querySelector('#consentAnalytics').checked = has('analytics');
    dialog.querySelector('#consentMedia').checked = has('media');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('[data-consent-choice], [data-consent-open]');
    if (!el) return;
    e.preventDefault();
    if (el.hasAttribute('data-consent-open')) { open(el); return; }
    var all = el.getAttribute('data-consent-choice') === 'all';
    set({ analytics: all, media: all });
    if (dialog && dialog.open) dialog.close();
  });

  window.IRDConsent = { has: has, set: set, open: open };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showBanner, { once: true });
  else showBanner();
})();
