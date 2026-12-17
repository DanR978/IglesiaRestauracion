/* ============================================================================
 * routes/(admin)/admin/manifest.webmanifest — the admin as an installed app (S37b, D-045)
 * ----------------------------------------------------------------------------
 * Prerendered to a static file next to the admin's pages. "Añadir a la
 * pantalla de inicio" opens the panel in its own window, without the
 * browser's bars, at Inicio — the sign-in page when there is no session.
 * Scoped to the admin, so the public site never opens inside it; a link out
 * of scope (the legacy panel) opens in the browser.
 *
 * Built from ROUTES and asset(), so it follows the base path: /app/admin/
 * until the cutover. The id follows it too — after the cutover an installed
 * copy is a different app and is installed again (G-008).
 *
 * The icons are the church's logo, unaltered, on white in a square
 * (static/icons/): the stored "apple-touch-icon" is the tall logo itself,
 * which a home screen letterboxes.
 * ========================================================================== */

import { asset } from '$app/paths';
import { ROUTES } from '#lib/auth/routes.js';
import { ADMIN_THEME_COLOR } from '#lib/components/admin/shell/shell.js';

export const prerender = true;

export function GET(): Response {
  const manifest = {
    name: 'Panel · Iglesia Restauración Divina',
    short_name: 'Panel IRD',
    description: 'El panel de administración de Iglesia Restauración Divina.',
    lang: 'es',
    dir: 'ltr',
    id: ROUTES.home,
    start_url: ROUTES.home,
    scope: ROUTES.home,
    display: 'standalone',
    orientation: 'any',
    theme_color: ADMIN_THEME_COLOR.light,
    background_color: '#ffffff',
    icons: [
      { src: asset('icons/app-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: asset('icons/app-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: asset('icons/app-maskable-512.png'),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { 'content-type': 'application/manifest+json' },
  });
}
