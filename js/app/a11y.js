/* ============================================================================
 * /js/app/a11y.js — modal plumbing shared by the menu and the intro (D-042)
 * ----------------------------------------------------------------------------
 * lockScroll/unlockScroll: reference-counted and iOS-safe (the body is fixed
 *   at its scroll offset, then restored). It only toggles html.is-locked and a
 *   custom property, so it never fights the legacy modals that set
 *   body.style.overflow directly.
 * setInert: marks only the elements it changed, so releasing never un-inerts
 *   something another dialog had made inert.
 * trapFocus: keeps Tab inside a container; returns the release function.
 *
 * Usage:
 *   import { lockScroll, unlockScroll, setInert, trapFocus } from '/js/app/a11y.js';
 *   lockScroll(); const release = trapFocus(dialog); setInert('main, footer', true);
 * ========================================================================== */

let _lockDepth = 0;
let _savedY = 0;

export function lockScroll() {
  if (_lockDepth++ > 0) return;
  const root = document.documentElement;
  _savedY = window.scrollY;
  root.style.setProperty('--lock-top', `${-_savedY}px`);
  root.classList.add('is-locked');
}

export function unlockScroll() {
  if (_lockDepth === 0 || --_lockDepth > 0) return;
  const root = document.documentElement;
  root.classList.remove('is-locked');
  root.style.removeProperty('--lock-top');
  const smooth = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, _savedY);
  root.style.scrollBehavior = smooth;
}

const INERT_MARK = 'data-ird-inert';

export function setInert(selectors, on) {
  for (const el of document.querySelectorAll(selectors)) {
    if (on) {
      if (el.inert) continue;
      el.inert = true;
      el.setAttribute(INERT_MARK, '');
    } else if (el.hasAttribute(INERT_MARK)) {
      el.inert = false;
      el.removeAttribute(INERT_MARK);
    }
  }
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length > 0 && !el.closest('[inert]'));
}

export function trapFocus(root) {
  const onKey = (e) => {
    if (e.key !== 'Tab') return;
    const list = focusables(root);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
