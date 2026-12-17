/* ============================================================================
 * web/src/service-worker/index.ts — the installed admin's worker (S37b, D-045)
 * ----------------------------------------------------------------------------
 * Registered by the admin layout only, scoped to the admin (never the public
 * pages), so the app opens at once on a second launch and opens at all
 * without a network. Deliberately small — the legacy sw.js taught that a
 * worker serving stale code is worse than none (it skips the admin for that
 * reason):
 *
 *   /_app/immutable/*   cache-first. The build names them by their content,
 *                       so a name never changes meaning; GitHub Pages only
 *                       lets the browser keep them ten minutes. Cached as
 *                       they are used — nothing is downloaded up front.
 *   a page (navigate)   network-first: online, always the deployed page;
 *                       offline, the last copy of it, else any admin page
 *                       (each is the same empty shell, D-036 — the router
 *                       draws the page the address names).
 *   everything else     the network, untouched: Supabase, the CDN,
 *                       version.json (G-037), the manifest.
 *
 * No skipWaiting: a new worker waits until the open panel windows close, so
 * a page never loses the chunks it was built with mid-session. When it takes
 * over it drops the files the current build no longer has and the pages
 * cached by the previous one.
 *
 * Type-checked on its own (./tsconfig.json: the WebWorker lib, not the DOM),
 * as Kit 3 requires — `npm run check` runs both.
 * ========================================================================== */

import { version } from '$app/env';
import { immutable } from '$app/manifest';
import { self as worker } from '$app/service-worker';

const IMMUTABLE_CACHE = 'ird-admin-immutable';
const PAGES_CACHE = `ird-admin-pages-${version}`;
const PAGES_PREFIX = 'ird-admin-pages-';

/** The app's root: where this worker is served (/app/ until the cutover). */
const BASE = new URL('./', worker.location.href);

/** This build's content-hashed files, as absolute paths. */
const IMMUTABLE = new Set(immutable.map(({ path }) => new URL(path, BASE).pathname));

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(PAGES_PREFIX) && name !== PAGES_CACHE) await caches.delete(name);
      }
      const files = await caches.open(IMMUTABLE_CACHE);
      for (const request of await files.keys()) {
        if (!IMMUTABLE.has(new URL(request.url).pathname)) await files.delete(request);
      }
    })(),
  );
});

async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(IMMUTABLE_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const copy = (await cache.match(request)) ?? (await cache.match(worker.registration.scope));
    if (copy) return copy;
    throw error;
  }
}

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== worker.location.origin) return;
  if (IMMUTABLE.has(url.pathname)) event.respondWith(cacheFirst(request));
  else if (request.mode === 'navigate') event.respondWith(networkFirst(request));
});
