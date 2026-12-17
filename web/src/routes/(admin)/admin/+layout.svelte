<script lang="ts">
  // The admin surface root (D-021): admin tokens apply under
  // [data-surface="admin"], so the overlay hosts live inside it — a host
  // portaled to <body> would paint the public gold. Links preload their code
  // on tap, not hover: the sidebar is passed over all the time, and no admin
  // route has a load to run early (the guard lives in the (app) layout).
  //
  // The installed app (S37b, D-045): the manifest, the home-screen icon, the
  // system bar's colour following the admin's own theme, and the page drawn
  // edge to edge (viewport-fit=cover) — the shell pads itself out of the
  // notch and the home indicator with env(safe-area-inset-*). A second
  // viewport <meta>: the later one wins, and app.html's stays for the public
  // pages, which do not pad for the notch. The worker (src/service-worker/)
  // is the admin's alone: registered here, scoped here, and not in dev, where
  // a cached chunk would hide the edit just made.
  //
  // Frame guard (D-037): `frame-ancestors` cannot come from a <meta> and Pages
  // sends no headers, so a framed admin page mounts nothing but a refusal —
  // nothing to click through to. Theme: the root layout applies the admin's
  // own preference on admin paths (D-038); nothing to do here.
  import { dev } from '$app/env';
  import { asset } from '$app/paths';
  import { ROUTES } from '#lib/auth/routes.js';
  import ActionSheetHost from '#lib/components/ActionSheetHost.svelte';
  import ConfirmHost from '#lib/components/ConfirmHost.svelte';
  import ToastHost from '#lib/components/ToastHost.svelte';
  import { ADMIN_THEME_COLOR, isFramed } from '#lib/components/admin/shell/shell.js';
  import { adminTheme } from '#lib/theme.svelte.js';
  import type { LayoutProps } from './$types';

  let { children }: LayoutProps = $props();

  const framed = isFramed();

  $effect(() => {
    if (dev || framed || !('serviceWorker' in navigator)) return;
    // The worker sits at the app's root, one level above the admin.
    const script = new URL('../service-worker.js', location.origin + ROUTES.home);
    navigator.serviceWorker.register(script, { scope: ROUTES.home }).catch((error: unknown) => {
      console.warn('[admin] service worker not registered:', error);
    });
  });
</script>

<svelte:head>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <link rel="manifest" href="{ROUTES.home}manifest.webmanifest" />
  <meta name="theme-color" content={ADMIN_THEME_COLOR[adminTheme.resolved]} />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Panel IRD" />
  <link rel="apple-touch-icon" href={asset('icons/app-180.png')} />
</svelte:head>

<div data-surface="admin" data-sveltekit-preload-data="tap">
  {#if framed}
    <main class="adm-framed">
      <h1 class="adm-framed__title">El panel no se puede abrir aquí</h1>
      <p class="adm-framed__text">
        Por seguridad, el panel de la iglesia solo funciona en su propia ventana.
      </p>
      <!-- This page's own address, opened outside the frame. -->
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a class="adm-framed__link" href={location.href} target="_blank" rel="noopener noreferrer">
        Abrir el panel en una pestaña nueva
      </a>
    </main>
  {:else}
    {@render children()}
    <ToastHost />
    <ConfirmHost />
    <ActionSheetHost />
  {/if}
</div>

<style>
  .adm-framed {
    max-inline-size: 32rem;
    margin-inline: auto;
    padding: var(--pd-lg) var(--pd-md);
    color: var(--color-text);
  }

  .adm-framed__title {
    font-size: var(--fs-xl);
    font-weight: var(--fw-bold);
    line-height: 1.2;
  }

  .adm-framed__text {
    margin: 0.75rem 0 1rem;
    color: var(--color-muted);
    font-size: var(--fs-base);
    line-height: 1.5;
  }

  .adm-framed__link {
    color: var(--color-text);
    font-weight: var(--fw-semibold);
  }
</style>
