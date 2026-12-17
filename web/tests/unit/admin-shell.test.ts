// S37 — the admin shell's contract (shell.ts) and the page-title store: how
// the nav is grouped, which item is the open page, the tab title, the frame
// check, and the legacy panel's address. S37b: which places get a tab on a
// phone (tabsFor), when a navigation slides (pageMotion), the bar colour
// held to the top bar's token, and the large title's collapsed flag.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SURFACES, visibleSurfacesFor, type Surface } from '#lib/auth/surfaces.js';
import {
  ADMIN_THEME_COLOR,
  LEGACY_PANEL_HREF,
  MAX_TABS,
  NAV_GROUPS,
  documentTitle,
  groupNav,
  isCurrentRoute,
  isFramed,
  pageMotion,
  tabLabel,
  tabsFor,
} from '#lib/components/admin/shell/shell.js';
import {
  pageTitle,
  setPageTitle,
  setTitleCollapsed,
} from '#lib/components/admin/shell/page-title.svelte.js';

/** The registry as if every surface were ported, at /admin/<key>/. */
const ALL_PORTED: Surface[] = SURFACES.map((s) => ({
  ...s,
  ported: true,
  route: s.key === 'inicio' ? '/admin/' : `/admin/${s.key}/`,
}));
const keys = (entries: readonly Surface[]) => entries.map((s) => s.key);

describe('groupNav', () => {
  it('keeps the legacy group order and leaves empty groups out', () => {
    const sections = groupNav(SURFACES.filter((s) => s.ported));
    expect(sections.map((s) => s.group)).toEqual(['Principal']);
    expect(sections[0].items.map((s) => s.key)).toEqual(['inicio', 'cuenta']);
  });

  it('every group in order, items in registry order, when everything is ported', () => {
    const all = SURFACES.map((s) => ({ ...s, ported: true, route: `/admin/${s.key}/` }));
    const sections = groupNav(all);
    expect(sections.map((s) => s.group)).toEqual([...NAV_GROUPS]);
    expect(sections.flatMap((s) => s.items.map((i) => i.key))).toEqual(
      NAV_GROUPS.flatMap((g) => all.filter((s) => s.group === g).map((s) => s.key)),
    );
  });

  it('leaves out a surface it cannot link to', () => {
    expect(groupNav(SURFACES.filter((s) => !s.ported))).toEqual([]);
  });

  it('a treasurer sees only what perms would show', () => {
    const nav = visibleSurfacesFor({ role: 'treasurer' }).filter((s) => s.ported);
    expect(groupNav(nav).flatMap((s) => s.items.map((i) => i.label))).toEqual([
      'Inicio',
      'Mi cuenta',
    ]);
  });
});

describe('isCurrentRoute', () => {
  const home = '/app/admin/';

  it('Inicio is current on itself only', () => {
    expect(isCurrentRoute(home, '/app/admin/', home)).toBe(true);
    expect(isCurrentRoute(home, '/app/admin/cuenta/', home)).toBe(false);
  });

  it('a section is current on itself and on the pages inside it', () => {
    expect(isCurrentRoute('/app/admin/cuenta/', '/app/admin/cuenta/', home)).toBe(true);
    expect(isCurrentRoute('/app/admin/tesoreria/', '/app/admin/tesoreria/recibos/', home)).toBe(
      true,
    );
    expect(isCurrentRoute('/app/admin/cuenta/', '/app/admin/', home)).toBe(false);
    expect(isCurrentRoute('/app/admin/cuenta/', '/app/admin/cuentas/', home)).toBe(false);
  });
});

describe('documentTitle', () => {
  it('"<title> · Panel · Iglesia Restauración Divina"', () => {
    expect(documentTitle('Inicio')).toBe('Inicio · Panel · Iglesia Restauración Divina');
    expect(documentTitle('  Mi cuenta ')).toBe('Mi cuenta · Panel · Iglesia Restauración Divina');
  });

  it('just the panel and the church without a title', () => {
    expect(documentTitle('')).toBe('Panel · Iglesia Restauración Divina');
    expect(documentTitle('   ')).toBe('Panel · Iglesia Restauración Divina');
  });
});

describe('isFramed (D-037)', () => {
  it('a top-level window is not framed', () => {
    expect(isFramed()).toBe(false);
    const self = {} as Window;
    expect(isFramed({ top: self, self })).toBe(false);
  });

  it('a window inside another is', () => {
    expect(isFramed({ top: {} as Window, self: {} as Window })).toBe(true);
  });

  it('a browser that will not say counts as framed', () => {
    const view = {
      self: {} as Window,
      get top(): Window {
        throw new DOMException('Blocked', 'SecurityError');
      },
    };
    expect(isFramed(view)).toBe(true);
  });
});

describe('the legacy panel', () => {
  it('is the domain root /admin/, never under a base path', () => {
    expect(LEGACY_PANEL_HREF).toBe('/admin/');
  });
});

describe('page-title store', () => {
  it('shows the last title set, and a page leaving takes only its own back', () => {
    const leaveA = setPageTitle('Inicio');
    expect(pageTitle.current).toBe('Inicio');

    // The next page mounts before the previous one is torn down.
    const leaveB = setPageTitle(' Mi cuenta ');
    expect(pageTitle.current).toBe('Mi cuenta');
    leaveA();
    expect(pageTitle.current).toBe('Mi cuenta');

    leaveB();
    expect(pageTitle.current).toBe('');
  });
});

describe('page-title store — the large title (S37b)', () => {
  it('reports whether the large title is out of view', () => {
    expect(pageTitle.collapsed).toBe(false);
    setTitleCollapsed(true);
    expect(pageTitle.collapsed).toBe(true);
    setTitleCollapsed(false);
    expect(pageTitle.collapsed).toBe(false);
  });
});

describe('tabsFor (D-045)', () => {
  it('a developer-admin: four busiest places, then Más with the rest in priority order', () => {
    const layout = tabsFor(ALL_PORTED, false);
    expect(keys(layout.tabs)).toEqual(['inicio', 'calendario', 'special-events', 'treasury']);
    expect(layout.more).toBe(true);
    expect(keys(layout.overflow)).toEqual([
      'discipulado',
      'galeria',
      'upcoming',
      'analytics',
      'leaders',
      'ministries',
      'users',
      'activity',
      'settings',
    ]);
  });

  it('never makes Mi cuenta a tab — it is behind the avatar', () => {
    const layout = tabsFor(ALL_PORTED, false);
    expect(keys([...layout.tabs, ...layout.overflow])).not.toContain('cuenta');
  });

  it('five places or fewer, none left in the legacy panel: all tabs, no Más', () => {
    const treasurer = visibleSurfacesFor({ role: 'treasurer' }).map(
      (s) => ALL_PORTED.find((p) => p.key === s.key) as Surface,
    );
    const layout = tabsFor(treasurer, false);
    expect(keys(layout.tabs)).toEqual(['inicio', 'calendario', 'treasury', 'upcoming']);
    expect(layout.more).toBe(false);
    expect(layout.overflow).toEqual([]);
  });

  it('exactly five fit without Más', () => {
    const five = ALL_PORTED.filter((s) =>
      ['inicio', 'calendario', 'special-events', 'treasury', 'discipulado'].includes(s.key),
    );
    expect(tabsFor(five, false)).toMatchObject({ more: false, overflow: [] });
    expect(tabsFor(five, false).tabs).toHaveLength(MAX_TABS);
  });

  it('places still in the legacy panel need Más, even when the ported ones fit', () => {
    const layout = tabsFor(
      SURFACES.filter((s) => s.ported),
      true,
    );
    expect(keys(layout.tabs)).toEqual(['inicio']);
    expect(layout.more).toBe(true);
  });

  it('never more than five slots, Más included', () => {
    for (const hasLegacy of [false, true]) {
      const layout = tabsFor(ALL_PORTED, hasLegacy);
      expect(layout.tabs.length + (layout.more ? 1 : 0)).toBeLessThanOrEqual(MAX_TABS);
    }
  });

  it('one word per tab where the nav label is longer', () => {
    const label = (key: string) => tabLabel(ALL_PORTED.find((s) => s.key === key) as Surface);
    expect(label('special-events')).toBe('Registros');
    expect(label('settings')).toBe('Ajustes');
    expect(label('treasury')).toBe('Tesorería');
  });
});

describe('pageMotion (D-045)', () => {
  const map = {
    home: '/admin/',
    more: '/admin/mas/',
    tabs: ['/admin/', '/admin/calendario/', '/admin/special-events/', '/admin/treasury/'],
  };

  it('switching tabs never moves', () => {
    expect(pageMotion('/admin/', '/admin/calendario/', map)).toBeNull();
    expect(pageMotion('/admin/calendario/', '/admin/treasury/', map)).toBeNull();
    expect(pageMotion('/admin/treasury/', '/admin/', map)).toBeNull();
    expect(pageMotion('/admin/', '/admin/mas/', map)).toBeNull();
    expect(pageMotion('/admin/mas/', '/admin/', map)).toBeNull();
  });

  it('going deeper inside a section pushes; coming back pops', () => {
    expect(pageMotion('/admin/calendario/', '/admin/calendario/e-1/', map)).toBe('push');
    expect(pageMotion('/admin/calendario/e-1/', '/admin/calendario/', map)).toBe('pop');
  });

  it('Inicio is no stack: from it to a page inside a tab is a tab switch', () => {
    expect(pageMotion('/admin/', '/admin/calendario/e-1/', map)).toBeNull();
  });

  it('Más pushes into the places it lists, and they pop back to it', () => {
    expect(pageMotion('/admin/mas/', '/admin/activity/', map)).toBe('push');
    expect(pageMotion('/admin/activity/', '/admin/mas/', map)).toBe('pop');
    expect(pageMotion('/admin/activity/x/', '/admin/mas/', map)).toBe('pop');
  });

  it('from a page inside a tab, the Más tab is a tab switch', () => {
    expect(pageMotion('/admin/calendario/e-1/', '/admin/mas/', map)).toBeNull();
    expect(pageMotion('/admin/mas/', '/admin/calendario/', map)).toBeNull();
  });

  it('the same page (a query change) never moves', () => {
    expect(pageMotion('/admin/activity/', '/admin/activity/', map)).toBeNull();
  });
});

describe('the bar colour (S37b)', () => {
  it('is the top bar’s --color-dark in each theme', () => {
    const colors = readFileSync('src/lib/styles/tokens/colors.css', 'utf8');
    const darkValues = [...colors.matchAll(/--color-dark:\s*(#[0-9a-f]{6})/gi)].map((m) =>
      m[1].toLowerCase(),
    );
    expect(darkValues[0]).toBe(ADMIN_THEME_COLOR.light);
    expect(darkValues.slice(1)).toEqual(darkValues.slice(1).map(() => ADMIN_THEME_COLOR.dark));
    expect(darkValues.length).toBeGreaterThan(1);
  });
});
