/* ============================================================================
 * /js/app/site-nav.js — header bar, desktop mega menu, mobile curtain (D-042)
 * ----------------------------------------------------------------------------
 * Markup comes from src/header.html (inlined at build). New ids on purpose
 * (#siteMenuToggle / #siteMenu): a stale cached js/app/ui.js looks for
 * #burgerToggle and simply does nothing.
 *
 * Bar: .is-scrolled past 80px (off below 60), .is-hidden while scrolling down
 *   past 400px — never while a panel is open or focus is inside the header.
 * Mega (≥1181px): hover intent, click toggles, Esc closes and refocuses.
 * Curtain (≤1180px): #siteMenu is the dialog and holds its own close button;
 *   focus is trapped inside it, the rest of the page is inert, scroll locked.
 *
 * Usage: loaded by /js/app/site.js — no exports.
 * ========================================================================== */
import { lockScroll, unlockScroll, setInert, trapFocus } from './a11y.js';

const DESKTOP = window.matchMedia('(min-width: 1181px)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const OUTSIDE_MENU = 'main, footer, .mobile-bar, .whatsapp-fab, .floating-ui__peek, .skip-link, .site-bar';

function wireBar(header, bar) {
  let lastY = window.scrollY;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    if (y > 80) bar.classList.add('is-scrolled');
    else if (y < 60) bar.classList.remove('is-scrolled');

    const busy = header.querySelector('.site-mega__item.is-open') || header.contains(document.activeElement);
    if (y > 400 && y > lastY + 4 && !busy) bar.classList.add('is-hidden');
    else if (y < lastY - 4 || y <= 400) bar.classList.remove('is-hidden');
    lastY = y;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  header.addEventListener('focusin', () => bar.classList.remove('is-hidden'));
  update();
}

function wireMega(header) {
  const items = [...header.querySelectorAll('.site-mega__item')];
  let enterTimer = 0;
  let leaveTimer = 0;
  let openedByHoverAt = 0;

  const set = (item, open) => {
    item.classList.toggle('is-open', open);
    item.querySelector('.site-mega__trigger')?.setAttribute('aria-expanded', String(open));
  };
  const closeAll = (except) => items.forEach((i) => i !== except && set(i, false));

  for (const item of items) {
    const trigger = item.querySelector('.site-mega__trigger');
    if (!trigger) continue;

    item.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !DESKTOP.matches) return;
      clearTimeout(leaveTimer);
      enterTimer = setTimeout(() => { closeAll(item); set(item, true); openedByHoverAt = performance.now(); }, 80);
    });
    item.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(enterTimer);
      leaveTimer = setTimeout(() => set(item, false), 160);
    });
    trigger.addEventListener('click', (e) => {
      const open = item.classList.contains('is-open');
      // A click right after hover opened it should not slam it shut;
      // keyboard activation (detail === 0) always toggles.
      if (open && e.detail !== 0 && performance.now() - openedByHoverAt < 500) return;
      closeAll(item);
      set(item, !open);
    });
    item.addEventListener('focusout', (e) => {
      if (!item.contains(e.relatedTarget)) set(item, false);
    });
    item.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !item.classList.contains('is-open')) return;
      set(item, false);
      trigger.focus();
    });
  }
  document.addEventListener('click', (e) => {
    if (!header.contains(e.target)) closeAll();
  });
}

function wireMenu(header) {
  const toggle = header.querySelector('#siteMenuToggle');
  const menu = header.querySelector('#siteMenu');
  if (!toggle || !menu) return;
  const close = menu.querySelector('[data-menu-close]');
  const root = document.documentElement;
  let releaseTrap = null;
  let isOpen = false;

  const open = () => {
    if (isOpen) return;
    isOpen = true;
    menu.hidden = false;
    // Next frame, so the curtain transitions from its closed clip-path.
    requestAnimationFrame(() => menu.classList.add('is-open'));
    root.classList.add('site-menu-open');
    toggle.setAttribute('aria-expanded', 'true');
    lockScroll();
    setInert(OUTSIDE_MENU, true);
    releaseTrap = trapFocus(menu);
    const first = menu.querySelector('.site-menu__nav a, .site-menu__nav button') ?? close;
    setTimeout(() => first?.focus({ preventScroll: true }), REDUCED.matches ? 0 : 60);
  };

  const shut = ({ restoreFocus = true } = {}) => {
    if (!isOpen) return;
    isOpen = false;
    menu.classList.remove('is-open');
    root.classList.remove('site-menu-open');
    toggle.setAttribute('aria-expanded', 'false');
    releaseTrap?.();
    releaseTrap = null;
    setInert(OUTSIDE_MENU, false);
    unlockScroll();
    const hide = () => { if (!isOpen) menu.hidden = true; };
    if (REDUCED.matches) hide();
    else setTimeout(hide, 600);
    if (restoreFocus) toggle.focus({ preventScroll: true });
  };

  toggle.addEventListener('click', () => (isOpen ? shut() : open()));
  close?.addEventListener('click', () => shut());
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); shut(); }
  });
  menu.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (link) shut({ restoreFocus: false });
  });
  DESKTOP.addEventListener('change', (e) => { if (e.matches) shut({ restoreFocus: false }); });

  // Groups: one open at a time.
  const groups = [...menu.querySelectorAll('.site-menu__group-toggle')];
  for (const btn of groups) {
    btn.addEventListener('click', () => {
      const expand = btn.getAttribute('aria-expanded') !== 'true';
      for (const other of groups) {
        other.setAttribute('aria-expanded', String(other === btn && expand));
        other.closest('.site-menu__group')?.classList.toggle('is-open', other === btn && expand);
      }
    });
  }
}

function wire() {
  const header = document.getElementById('header');
  const bar = header?.querySelector('.site-bar');
  if (!bar || header.dataset.navWired) return;
  header.dataset.navWired = '1';
  wireBar(header, bar);
  wireMega(header);
  wireMenu(header);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true });
else wire();
// Pages whose header is fetched at runtime (event pages) announce it here.
document.addEventListener('header:ready', wire);
