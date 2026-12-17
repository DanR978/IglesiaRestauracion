// S37 — the admin shell in real browsers, against `vite preview` (base '').
// What jsdom cannot show: the prerendered shell is a real file that boots
// (D-036) and carries noindex; a signed-out visit is turned to the sign-in
// page; and, with a mocked signed-in session, the rendered shell — landmarks,
// nav, the phone app at 360px (S37b: tab bar, Más, the account menu, the
// compact title), logout, the expired screen,
// the sticky topbar's scroll padding, no sideways scroll, axe in both themes.
//
// No backend is contacted: the e2e build's Supabase is the preview itself,
// under SUPABASE_PATH (playwright.config.ts, S39) — the few endpoints the
// shell uses are answered here; every request to another origin than the
// preview and the pinned CDN is aborted and recorded. The session is seeded in
// localStorage before the app boots (a 3-part JWT at aal2: the store reads
// the level from the token, with no network call).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Request } from '@playwright/test';
import { STORAGE_KEY, SUPABASE_PATH } from './helpers/supabase';

const CDN_ORIGIN = 'https://cdnjs.cloudflare.com';
const ADMIN_THEME_KEY = 'ird.app.admin.theme';

const USER_ID = '6f1c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f';
const PROFILE = {
  id: USER_ID,
  display_name: 'Ana Pérez',
  role: 'admin',
  allowed_tabs: [],
  ministry_id: null,
  ministry_ids: [],
  preset_id: null,
  avatar_url: null,
  created_at: '2026-01-01T00:00:00Z',
  ministries: null,
};

const base64url = (value: object | string) =>
  Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

/** A session as supabase-js stores it, valid for an hour, two-step verified. */
function storedSession(): object {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    aud: 'authenticated',
    exp: now + 3600,
    iat: now,
    sub: USER_ID,
    email: 'ana@example.org',
    role: 'authenticated',
    aal: 'aal2',
    amr: [
      { method: 'totp', timestamp: now },
      { method: 'password', timestamp: now },
    ],
    session_id: '0b0e2f6c-9c4d-4f8e-9a1b-2c3d4e5f6a7b',
  };
  return {
    // auth-js checks each part is base64url before it reads the claims; nothing verifies the signature.
    access_token: [{ alg: 'HS256', typ: 'JWT' }, claims, 'e2e-mock-signature']
      .map(base64url)
      .join('.'),
    refresh_token: 'refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    user: {
      id: USER_ID,
      aud: 'authenticated',
      role: 'authenticated',
      email: 'ana@example.org',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      factors: [{ id: 'f-1', status: 'verified', factor_type: 'totp' }],
      created_at: '2026-01-01T00:00:00Z',
    },
  };
}

/** Inicio's reads for PROFILE (an Administrador without system tabs): its tiles' counts… */
const INICIO_COUNTS = new Set([
  '/rest/v1/calendar_events',
  '/rest/v1/events',
  '/rest/v1/discipleship_interests',
  '/rest/v1/gallery_albums',
]);
/** …and the next events and the church books behind the Balance tile. */
const INICIO_LISTS = new Set([
  '/rest/v1/calendar_events',
  '/rest/v1/fin_income',
  '/rest/v1/fin_expenses',
  '/rest/v1/fin_payables',
]);

interface Backend {
  /** Requests answered from the mock, as "METHOD /path". */
  readonly answered: string[];
  /** Requests to an origin the page has no business with — aborted. */
  readonly refused: string[];
}

/** Answer the app's Supabase (on the preview); refuse everything off the preview origin. */
async function fakeBackend(page: Page, baseURL: string | undefined): Promise<Backend> {
  const preview = new URL(baseURL ?? 'http://localhost').origin;
  const backend: Backend = { answered: [], refused: [] };
  await page.route(
    (url) =>
      (url.origin !== preview && url.origin !== CDN_ORIGIN) ||
      url.pathname.startsWith(`${SUPABASE_PATH}/`),
    async (route) => {
      const request: Request = route.request();
      const url = new URL(request.url());
      if (url.origin !== preview) {
        backend.refused.push(`${request.method()} ${url.pathname} @ ${url.origin}`);
        return route.abort();
      }
      const path = url.pathname.slice(SUPABASE_PATH.length);
      const call = `${request.method()} ${path}`;
      backend.answered.push(call);
      if (path === '/rest/v1/profiles' && request.method() === 'GET') {
        return route.fulfill({ status: 200, json: [PROFILE] });
      }
      if (path === '/auth/v1/logout') return route.fulfill({ status: 204 });
      if (path === '/auth/v1/settings') {
        return route.fulfill({ status: 200, json: { external: {} } });
      }
      // Inicio (S41), the page the shell opens on, reads its own cards: head
      // counts (the total travels in Content-Range) and lists — all empty here.
      if (request.method() === 'HEAD' && INICIO_COUNTS.has(url.pathname)) {
        return route.fulfill({
          status: 200,
          headers: {
            'content-range': '*/0',
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'Content-Range',
          },
        });
      }
      if (request.method() === 'GET' && INICIO_LISTS.has(url.pathname)) {
        return route.fulfill({ status: 200, json: [] });
      }
      return route.fulfill({ status: 404, json: { message: 'not mocked' } });
    },
  );
  return backend;
}

/** Store the session (and a forced admin theme) before any of the app's scripts run. */
async function signIn(page: Page, theme?: 'light' | 'dark'): Promise<void> {
  await page.addInitScript(
    ({ key, session, themeKey, theme: forced }) => {
      try {
        // Only once per test: a later page load must see what the app left there.
        if (sessionStorage.getItem('e2e-seeded')) return;
        sessionStorage.setItem('e2e-seeded', '1');
        localStorage.setItem(key, JSON.stringify(session));
        if (forced) localStorage.setItem(themeKey, forced);
      } catch {
        // Storage refused: the shell assertions below fail loudly instead.
      }
    },
    { key: STORAGE_KEY, session: storedSession(), themeKey: ADMIN_THEME_KEY, theme },
  );
}

async function openShell(page: Page, theme?: 'light' | 'dark'): Promise<void> {
  await signIn(page, theme);
  await page.goto('/admin/');
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
  if (theme) await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Navegación del panel' });
const tabBar = (page: Page) => page.getByRole('navigation', { name: 'Secciones del panel' });

async function seriousViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

const scrollsSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

test.describe('the prerendered admin shell', () => {
  test('is a real page that carries noindex and a title before the app boots', async ({
    request,
  }) => {
    const response = await request.get('/admin/');
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).toContain('<title>Panel · Iglesia Restauración Divina</title>');
    // Client-rendered (ssr = false): nothing of the panel is in the file.
    expect(html).not.toContain('adm-shell');
  });

  test('a signed-out visit is turned to the sign-in page, keeping where it was going', async ({
    page,
    baseURL,
  }) => {
    await fakeBackend(page, baseURL);

    await page.goto('/admin/');
    await page.waitForURL((url) => url.pathname === '/admin/acceso/');

    await page.goto('/admin/?seccion=resumen');
    await page.waitForURL(
      (url) =>
        url.pathname === '/admin/acceso/' &&
        url.searchParams.get('next') === '/admin/?seccion=resumen',
    );
  });

  test('the legacy email contract is honoured before anything else', async ({ page, baseURL }) => {
    await fakeBackend(page, baseURL);
    // invitacion/ (S39) scrubs the one-time query from the address the moment
    // it starts, so the proof is what it spends: the token from this URL.
    const spent = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/auth/v1/verify'),
    );

    await page.goto('/admin/?action=accept-invite&token_hash=abc123&type=invite');
    await page.waitForURL((url) => url.pathname === '/admin/acceso/invitacion/');
    expect((await spent).postDataJSON()).toMatchObject({ token_hash: 'abc123', type: 'invite' });
  });
});

test.describe('signed in — desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('renders the shell: landmarks, grouped nav, the legacy link, the account', async ({
    page,
    baseURL,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const backend = await fakeBackend(page, baseURL);
    await openShell(page);

    await expect(page).toHaveTitle('Inicio · Panel · Iglesia Restauración Divina');
    await expect(page.getByRole('banner')).toContainText('Iglesia Restauración Divina');
    await expect(tabBar(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Tu cuenta' })).toBeHidden();
    const nav = navigation(page);
    await expect(nav.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'Mi cuenta' })).toHaveAttribute(
      'href',
      '/admin/cuenta/',
    );
    const legacy = nav.getByRole('link', { name: 'Abrir panel actual' });
    await expect(legacy).toHaveAttribute('href', '/admin/');
    await expect(legacy).toHaveAccessibleDescription(
      'Las demás secciones siguen en el panel actual.',
    );
    await expect(page.getByText('Ana Pérez')).toBeVisible();
    await expect(page.getByText('Administrador')).toBeVisible();
    await expect(page.getByRole('main')).toHaveAttribute('id', 'contenido');

    // The sticky topbar's height is the page's scroll padding (WCAG 2.4.11).
    const padding = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollPaddingTop,
    );
    const bar = await page.getByRole('banner').boundingBox();
    expect(Number.parseFloat(padding)).toBeCloseTo(bar?.height ?? 0, 0);
    expect(bar?.height).toBeCloseTo(60, 0);

    expect(await scrollsSideways(page)).toBe(false);
    expect(backend.refused).toEqual([]);
    // The shell reads only the profile (twice in WebKit, where supabase-js
    // reports the restored session while the store's first read is still
    // running); everything else is Inicio's own cards (S41).
    expect(backend.answered.length).toBeGreaterThan(0);
    expect(new Set(backend.answered)).toEqual(
      new Set([
        'GET /rest/v1/profiles',
        ...[...INICIO_COUNTS].map((path) => `HEAD ${path}`),
        ...[...INICIO_LISTS].map((path) => `GET ${path}`),
      ]),
    );
    expect(errors).toEqual([]);
  });

  test('the skip link is the first stop and lands on the content', async ({
    page,
    baseURL,
    browserName,
  }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);
    const skip = page.getByRole('link', { name: 'Saltar al contenido' });

    if (browserName === 'webkit') {
      // WebKit does not Tab to links by default: check where the link lands only.
      await skip.focus();
    } else {
      await page.keyboard.press('Tab');
      await expect(skip).toBeFocused();
    }
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('a reload keeps the page (every admin route is a real file)', async ({ page, baseURL }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
    await expect(navigation(page)).toBeVisible();
  });

  test('logout asks, signs this device out and opens the sign-in page with the notice', async ({
    page,
    baseURL,
  }) => {
    const backend = await fakeBackend(page, baseURL);
    await openShell(page);

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Cerrar sesión?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cerrar sesión' }).click();

    // The sign-in page (S39) reads `?aviso=` and then scrubs it from the
    // address: the notice it shows is the proof the reason arrived.
    await page.waitForURL((url) => url.pathname === '/admin/acceso/');
    await expect(page.getByRole('status')).toHaveText(/Sesión cerrada\./);
    expect(backend.answered).toContain('POST /auth/v1/logout');
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
  });

  test('a session ended elsewhere shows "Tu sesión expiró" with a way back in', async ({
    page,
    baseURL,
  }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);

    // Another tab signs out: supabase-js tells every tab on its channel.
    await page.evaluate((key) => {
      const channel = new BroadcastChannel(key);
      channel.postMessage({ event: 'SIGNED_OUT', session: null });
      channel.close();
    }, STORAGE_KEY);

    const heading = page.getByRole('heading', { level: 1, name: 'Tu sesión expiró' });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(navigation(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Iniciar sesión de nuevo' })).toHaveAttribute(
      'href',
      '/admin/acceso/?aviso=sesion-expirada',
    );
    await expect(page).toHaveTitle('Tu sesión expiró · Panel · Iglesia Restauración Divina');
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`axe: no serious or critical violations (${theme})`, async ({ page, baseURL }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await fakeBackend(page, baseURL);
      await openShell(page, theme);

      expect(await seriousViolations(page)).toEqual([]);
    });
  }
});

test.describe('signed in — 360px, the phone app', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('a bottom tab bar and the avatar; the title waits for the large one to scroll away', async ({
    page,
    baseURL,
  }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);

    await expect(navigation(page)).toHaveCount(0);
    const bar = tabBar(page);
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('link')).toHaveText(['Inicio', 'Más']);
    await expect(bar.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
    // Fixed to the bottom edge, every tab a full-height target.
    const box = await bar.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(740, 0);
    for (const tab of await bar.getByRole('link').all()) {
      expect((await tab.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    const account = page.getByRole('button', { name: 'Tu cuenta' });
    await expect(account).toBeVisible();
    expect((await account.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
    await expect(page.locator('.adm-topbar__brand')).toBeHidden();
    const banner = await page.getByRole('banner').boundingBox();
    expect(banner?.height).toBeCloseTo(56, 0);

    // At the top, the page's own large title says it; the bar stays quiet.
    const title = page.locator('.adm-topbar__title');
    await expect(title).toHaveText('Inicio');
    await expect(title).not.toHaveClass(/is-shown/);
    await page.evaluate(() => {
      const spacer = document.createElement('div');
      spacer.style.blockSize = '2000px';
      document.querySelector('.adm-main__column')?.append(spacer);
      window.scrollTo(0, 600);
    });
    await expect(title).toHaveClass(/is-shown/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(title).not.toHaveClass(/is-shown/);

    expect(await scrollsSideways(page)).toBe(false);
  });

  test('Más lists the rest — the legacy places open the panel — and the account', async ({
    page,
    baseURL,
  }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);

    await tabBar(page).getByRole('link', { name: 'Más' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Más' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/admin/mas/');
    await expect(tabBar(page).getByRole('link', { name: 'Más' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    const legacy = page.getByRole('region', { name: 'En el panel actual' });
    await expect(legacy.getByRole('link', { name: 'Tesorería' })).toHaveAttribute(
      'href',
      '/admin/',
    );
    await expect(legacy.getByRole('link', { name: 'Tesorería' })).toHaveAttribute(
      'rel',
      'external',
    );

    // The last row clears the tab bar once scrolled to.
    const last = page.getByRole('button', { name: 'Cerrar sesión' });
    await last.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const row = await last.boundingBox();
    const bar = await tabBar(page).boundingBox();
    expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);

    await page.getByRole('link', { name: 'Mi cuenta' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeVisible();
    expect(await scrollsSideways(page)).toBe(false);
  });

  test('a row given focus behind either bar comes out from under it (WCAG 2.4.11)', async ({
    page,
    baseURL,
  }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);
    await tabBar(page).getByRole('link', { name: 'Más' }).click();
    const row = page.getByRole('region', { name: 'En el panel actual' }).getByRole('link', {
      name: 'Tesorería',
    });
    await expect(row).toBeVisible();
    const bar = await tabBar(page).boundingBox();
    const banner = await page.getByRole('banner').boundingBox();
    const top = async () => (await row.boundingBox())?.y ?? 0;
    const bottom = async () => {
      const box = await row.boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0);
    };

    // Each time the row is on screen but behind a bar: nothing to scroll for
    // a browser that only knows the viewport's edges. (The spacers let the
    // row sit that low, and that high, on any screen.)
    await row.evaluate((el) => {
      const column = document.querySelector('.adm-main__column');
      for (const end of ['prepend', 'append'] as const) {
        const spacer = document.createElement('div');
        spacer.style.blockSize = '1000px';
        column?.[end](spacer);
      }
      window.scrollBy(0, el.getBoundingClientRect().bottom - (window.innerHeight - 2));
    });
    expect(await bottom()).toBeGreaterThan(bar?.y ?? 0);
    await row.focus();
    await expect(row).toBeFocused();
    // Within a pixel: scroll offsets are whole pixels, layout is not.
    await expect.poll(bottom).toBeLessThanOrEqual((bar?.y ?? 0) + 1);

    await row.evaluate((el) => {
      el.blur();
      window.scrollBy(0, el.getBoundingClientRect().top - 2);
    });
    expect(await top()).toBeLessThan((banner?.y ?? 0) + (banner?.height ?? 0));
    await row.focus();
    await expect.poll(top).toBeGreaterThanOrEqual((banner?.y ?? 0) + (banner?.height ?? 0) - 1);
  });

  test('the avatar opens the account menu; Mi cuenta goes to the account page', async ({
    page,
    baseURL,
  }) => {
    await fakeBackend(page, baseURL);
    await openShell(page);

    await page.getByRole('button', { name: 'Tu cuenta' }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    // A bottom sheet at this width: its own Cancelar closes it.
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Mi cuenta',
      'Abrir panel actual',
      'Cerrar sesión',
      'Cancelar',
    ]);

    await menu.getByRole('menuitem', { name: 'Mi cuenta' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeVisible();
    // Mi cuenta has no tab: no tab is marked open.
    await expect(tabBar(page).locator('[aria-current="page"]')).toHaveCount(0);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`axe on Más with the tab bar: no serious or critical violations (${theme})`, async ({
      page,
      baseURL,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await fakeBackend(page, baseURL);
      await openShell(page, theme);
      await tabBar(page).getByRole('link', { name: 'Más' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Más' })).toBeVisible();

      expect(await seriousViolations(page)).toEqual([]);
    });
  }
});
