// S37b, D-045 — the admin as an installed app, in the /app build: the
// manifest is a real file under the base, scoped to the admin, whose icons
// are square PNGs served by the app itself (no other origin); the pages link
// it, with the home-screen icon and the bar colour; and the admin's own
// worker registers at /app/service-worker.js with the admin as its scope,
// then answers the build's content-hashed files from its cache — never the
// pages' API calls. Chromium only: it is the engine whose workers Playwright
// drives. The worker is allowed here alone (playwright.app.config.ts blocks
// it elsewhere, so it never gets between page.route() and the mocks).
import { expect, test } from '@playwright/test';
import { watchViolations, type Violation } from '../e2e/helpers/csp';
import { APP_ORIGIN, under } from './app-base';

test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright drives workers in Chromium');
test.use({ serviceWorkers: 'allow' });

let violations: Violation[];

test.beforeEach(async ({ page }) => {
  violations = await watchViolations(page);
});

test.afterEach(() => {
  expect(violations, 'CSP violations under /app').toEqual([]);
});

/** The size a PNG declares in its IHDR chunk. */
function pngSize(bytes: Buffer): { width: number; height: number } {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('the manifest opens the admin standalone, scoped to it, with square icons of its own', async ({
  request,
}) => {
  const response = await request.get(under('admin/manifest.webmanifest'));
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    lang: 'es',
    display: 'standalone',
    id: under('admin/'),
    start_url: under('admin/'),
    scope: under('admin/'),
  });
  expect(manifest.icons.map((icon: { purpose: string }) => icon.purpose)).toEqual([
    'any',
    'any',
    'maskable',
  ]);
  for (const icon of manifest.icons as { src: string; sizes: string; type: string }[]) {
    expect(icon.src.startsWith(`${under('icons/')}`), icon.src).toBe(true);
    const file = await request.get(icon.src);
    expect(file.ok(), icon.src).toBe(true);
    expect(file.headers()['content-type']).toBe(icon.type);
    const { width, height } = pngSize(await file.body());
    expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
  }
});

test('an admin page links the manifest, the home-screen icon and the bar colour', async ({
  page,
}) => {
  await page.goto('admin/acceso/');
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    under('admin/manifest.webmanifest'),
  );
  // The admin's head is written in the browser (ssr = false shells, D-036),
  // where asset() gives an absolute address: compare the path it points to.
  await expect
    .poll(() =>
      page
        .locator('link[rel="apple-touch-icon"]')
        .evaluate((link: HTMLLinkElement) => new URL(link.href).pathname),
    )
    .toBe(under('icons/app-180.png'));
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    'content',
    /^#[0-9a-f]{6}$/,
  );
  // The admin draws edge to edge; its viewport <meta> is the last one.
  const viewports = await page
    .locator('meta[name="viewport"]')
    .evaluateAll((metas) => metas.map((m) => m.getAttribute('content')));
  expect(viewports.at(-1)).toContain('viewport-fit=cover');
});

test('the worker registers for the admin and answers the hashed files from its cache', async ({
  page,
}) => {
  await page.goto('admin/acceso/');
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();

  const registration = await page.evaluate(async () => {
    const ready = await navigator.serviceWorker.ready;
    return { scope: ready.scope, script: ready.active?.scriptURL };
  });
  expect(registration).toEqual({
    scope: `${APP_ORIGIN}${under('admin/')}`,
    script: `${APP_ORIGIN}${under('service-worker.js')}`,
  });

  // Controlled from the next load on: the hashed files come from the worker.
  const fromWorker: string[] = [];
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (path.startsWith(under('_app/immutable/')) && response.fromServiceWorker()) {
      fromWorker.push(path);
    }
  });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();

  expect(fromWorker.length).toBeGreaterThan(0);
});

test('the public pages are not the worker’s', async ({ page }) => {
  await page.goto('admin/acceso/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto('');

  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
});
