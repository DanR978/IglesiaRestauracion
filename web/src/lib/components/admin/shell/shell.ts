/* ============================================================================
 * web/src/lib/components/admin/shell/shell.ts — the admin shell's contract (S37)
 * ----------------------------------------------------------------------------
 * The non-visual half of AdminShell and its parts: the Spanish words, the
 * compact (phone-app) breakpoint, how the sidebar groups the nav and how the
 * tab bar picks its tabs (S37b, D-045), which item is the current page, the
 * document title, the frame check and the one way the shell leaves the app.
 * Retires the chrome of admin/index.html (#app: .topbar, #admNav,
 * #admNavBackdrop) and its wiring in js/pages/admin/index.js; pure apart from
 * isFramed() and leaveTo(), which read and move the window.
 *
 * Usage:
 *   import { groupNav, isCurrentRoute, documentTitle, tabsFor } from './shell';
 *   const sections = groupNav(perms.nav);
 *   const { tabs, more } = tabsFor(perms.nav, perms.legacy.length > 0);
 *   const current = isCurrentRoute(item.route, page.url.pathname, ROUTES.home);
 * ========================================================================== */

import type { Surface, SurfaceGroup, SurfaceKey } from '#lib/auth/surfaces.js';

export const CHURCH_NAME = 'Iglesia Restauración Divina';

/** The nav landmark's name (legacy #admNav's aria-label). */
export const NAV_LABEL = 'Navegación del panel';
/** The tab bar's landmark name (≤900px). */
export const TAB_BAR_LABEL = 'Secciones del panel';
export const LOGOUT_LABEL = 'Cerrar sesión';
/** The topbar's account button (≤900px): opens the account menu. */
export const ACCOUNT_MENU_LABEL = 'Tu cuenta';

/** The skip link's target: every admin page's <main>. */
export const CONTENT_ID = 'contenido';
export const SKIP_LINK_LABEL = 'Saltar al contenido';

/**
 * At or below this width the admin is laid out as a phone app (D-045): a
 * bottom tab bar instead of the sidebar, a compact top bar whose title
 * appears once the page's large title scrolls away, and the account behind
 * an avatar button. Above it, the desktop sidebar.
 */
export const COMPACT_QUERY = '(max-width: 900px)';

/**
 * The browser's bar colour (theme-color) and the installed app's: the top
 * bar's --color-dark in each theme (tokens/colors.css), so the system's bar
 * runs into it. A test holds the two in step.
 */
export const ADMIN_THEME_COLOR = { light: '#394548', dark: '#313537' } as const;

/* ── The tab bar (D-045) ──────────────────────────────────────────────── */

/** Five slots at most (HIG tab-bars: few tabs, no hidden or disabled ones). */
export const MAX_TABS = 5;

/** "Más": the last slot whenever the account has more places than fit. */
export const MORE_LABEL = 'Más';
export const MORE_ICON = 'ellipsis';

/**
 * Which surfaces earn a tab first: the ones staff open most (the day-to-day
 * work), then the rest in nav order. Mi cuenta is never a tab — it lives
 * behind the avatar button, as in the platform's own apps.
 */
export const TAB_PRIORITY: readonly SurfaceKey[] = [
  'inicio',
  'calendario',
  'special-events',
  'treasury',
  'discipulado',
  'galeria',
  'upcoming',
  'analytics',
  'leaders',
  'ministries',
  'users',
  'activity',
  'settings',
];

/** One word per tab where the nav label is longer (HIG: single-word labels). */
export const TAB_LABELS: Partial<Readonly<Record<SurfaceKey, string>>> = {
  'special-events': 'Registros',
  settings: 'Ajustes',
};

export interface TabLayout {
  /** The surfaces with a tab of their own, in priority order. */
  readonly tabs: readonly NavEntry[];
  /** The ported surfaces that did not fit: listed on the Más page. */
  readonly overflow: readonly NavEntry[];
  /** Whether the last slot is "Más" (overflow, or places only the legacy panel serves). */
  readonly more: boolean;
}

/**
 * Lay the account's ported surfaces out on the tab bar. Up to five tabs when
 * everything fits; otherwise four and "Más". Places the legacy panel still
 * serves also need "Más" (it lists them), so they reserve its slot.
 */
export function tabsFor(surfaces: readonly Surface[], hasLegacy: boolean): TabLayout {
  const rank = (key: SurfaceKey) => {
    const at = TAB_PRIORITY.indexOf(key);
    return at === -1 ? TAB_PRIORITY.length : at;
  };
  const entries = surfaces
    .filter(linkable)
    .filter((entry) => entry.key !== 'cuenta')
    .sort((a, b) => rank(a.key) - rank(b.key));
  const more = hasLegacy || entries.length > MAX_TABS;
  const room = more ? MAX_TABS - 1 : MAX_TABS;
  return { tabs: entries.slice(0, room), overflow: entries.slice(room), more };
}

/** The tab's word: the short label when the nav label is long. */
export function tabLabel(surface: Surface): string {
  return TAB_LABELS[surface.key] ?? surface.label;
}

/* ── Page motion on a phone (D-045) ───────────────────────────────────── */

/** How a navigation moves the content column: none, or the stack's push/pop. */
export type PageMotion = 'push' | 'pop' | null;

export interface MotionMap {
  readonly home: string;
  readonly more: string;
  /** The routes that have a tab of their own. */
  readonly tabs: readonly string[];
}

/** Path segments below Inicio: Inicio 0, a section 1, a page inside it 2. */
function depthBelow(home: string, pathname: string): number {
  if (!pathname.startsWith(home)) return 0;
  return pathname.slice(home.length).split('/').filter(Boolean).length;
}

/**
 * Whether going from one page to another is a push into a stack (slide in
 * from the trailing edge), a pop back out of it, or neither. Switching tabs
 * never moves (HIG motion: motion is rare on frequent interactions); going
 * deeper inside a section, or from Más into a place it lists, does — and
 * coming back is the pop.
 */
export function pageMotion(from: string, to: string, map: MotionMap): PageMotion {
  if (from === to) return null;
  const fromDepth = depthBelow(map.home, from);
  const toDepth = depthBelow(map.home, to);
  if (fromDepth >= 1 && toDepth > fromDepth && to.startsWith(from)) return 'push';
  if (toDepth >= 1 && fromDepth > toDepth && from.startsWith(to)) return 'pop';
  // A place Más leads to: not Inicio, not Más, and inside no tab's section.
  const listedInMore = (path: string) =>
    path !== map.home &&
    path !== map.more &&
    !map.tabs.some((tab) => isCurrentRoute(tab, path, map.home));
  if (from === map.more && listedInMore(to)) return 'push';
  if (to === map.more && listedInMore(from)) return 'pop';
  return null;
}

/**
 * The legacy panel, at the domain root whatever the app's base path is: the
 * port lives under /app until the cutover, the legacy panel never does. Never
 * through resolve(), which would put it under /app.
 */
export const LEGACY_PANEL_HREF = '/admin/';
export const LEGACY_PANEL_LABEL = 'Abrir panel actual';
export const LEGACY_PANEL_HINT = 'Las demás secciones siguen en el panel actual.';

/** The legacy nav's group order (admin/index.html #admNav). */
export const NAV_GROUPS: readonly SurfaceGroup[] = [
  'Principal',
  'Eventos',
  'Finanzas',
  'Comunidad',
  'Administración',
];

/** A surface the nav can link to: a ported one, with its route. */
export type NavEntry = Surface & { readonly route: string };

export interface NavSection {
  readonly group: SurfaceGroup;
  readonly items: readonly NavEntry[];
}

const linkable = (surface: Surface): surface is NavEntry => typeof surface.route === 'string';

/**
 * The nav's sections in group order, each item in the order it arrived
 * (the registry's). Groups with nothing visible are left out — legacy hid
 * an empty group's heading by hand (auth.js updateGroupHeadings) — and so is
 * a surface with no route of its own.
 */
export function groupNav(surfaces: readonly Surface[]): NavSection[] {
  const entries = surfaces.filter(linkable);
  return NAV_GROUPS.map((group) => ({
    group,
    items: entries.filter((entry) => entry.group === group),
  })).filter((section) => section.items.length > 0);
}

/**
 * Whether `route` is the page at `pathname`, or a page inside it. Inicio
 * (`home`) is the prefix of every admin route, so it matches exactly only.
 */
export function isCurrentRoute(route: string, pathname: string, home: string): boolean {
  if (pathname === route) return true;
  return route !== home && pathname.startsWith(route);
}

const TITLE_SUFFIX = `Panel · ${CHURCH_NAME}`;

/** "<title> · Panel · Iglesia Restauración Divina" — the browser tab's words. */
export function documentTitle(title: string): string {
  const own = title.trim();
  return own ? `${own} · ${TITLE_SUFFIX}` : TITLE_SUFFIX;
}

/**
 * Whether this window is inside a frame (D-037): `frame-ancestors` cannot be
 * sent from a <meta>, and Pages sends no headers. A browser that refuses to
 * say counts as framed.
 */
export function isFramed(
  view: { readonly top: unknown; readonly self: unknown } = window,
): boolean {
  try {
    return view.top !== view.self;
  } catch {
    return true;
  }
}

/**
 * Leave by a full page load that replaces this history entry: after a sign-out
 * nothing of the old session may stay in memory (legacy logout reloads too).
 */
export function leaveTo(url: string): void {
  window.location.replace(url);
}
