<!--
  AdminShell — the frame of every signed-in admin page (S37, D-036). The
  (app) layout renders it around its pages once the guard there has decided
  the visit may stay. Retires the legacy #app chrome
  (admin/index.html, shell.css) — see the parts for what each one fixes.

    skip link → <main id="contenido">        topbar <header>
    desktop: sidebar <nav "Navegación del panel">
    ≤900px:  tab bar <nav "Secciones del panel"> fixed to the bottom (S37b)
    <main id="contenido" tabindex="-1">      the content column: max 1200px,
                                             token padding (≥16px at 360px)

  It consumes the S38 stores and owns no access logic: the nav is perms.nav
  grouped, the account footer reads the session's profile and perms.roleLabel.
  What the session says decides the screen:
    ready      the shell around the page
    expired    "Tu sesión expiró" (ExpiredSession) — never stale data
    error      what failed + Reintentar (session.retry())
    otherwise  a loading state while the visit leaves for where the guard
               would have sent it — a Retry or a background read can end in
               signed-out / a second factor / no access after the page loaded

  ≤900px is the phone app (S37b, D-045): no drawer. The tab bar holds the
  account's most-used places and "Más" (the rest); the topbar's avatar opens
  the account menu — Mi cuenta, the legacy panel, Cerrar sesión. The content
  column reserves the tab bar's height so nothing ends up behind it.

  Logout asks first ("¿Cerrar sesión?"), signs this device out
  (signOut('local')) and leaves by a full page load for the sign-in page
  with the "Sesión cerrada." notice — askToSignOut() (./sign-out).

  Usage (src/routes/(admin)/admin/(app)/+layout.svelte):
    <AdminShell>{@render children()}</AdminShell>
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { goto, onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { accessTarget } from '#lib/auth/guard.js';
  import { withSignInNotice } from '#lib/auth/notice.js';
  import { ROUTES } from '#lib/auth/routes.js';
  import type { Surface } from '#lib/auth/surfaces.js';
  import StateError from '#lib/components/StateError.svelte';
  import StateLoading from '#lib/components/StateLoading.svelte';
  import { closeActionSheet, showActionSheet } from '#lib/components/action-sheet.svelte.js';
  import { prefersReducedMotion } from '#lib/reduced-motion.js';
  import { perms } from '#lib/stores/perms.svelte.js';
  import { session, type SessionStatus } from '#lib/stores/session.svelte.js';
  import ExpiredSession from './ExpiredSession.svelte';
  import PageHeader from './PageHeader.svelte';
  import Sidebar from './Sidebar.svelte';
  import TabBar from './TabBar.svelte';
  import Topbar from './Topbar.svelte';
  import { pageTitle } from './page-title.svelte';
  import {
    COMPACT_QUERY,
    CONTENT_ID,
    LEGACY_PANEL_HREF,
    LEGACY_PANEL_LABEL,
    LOGOUT_LABEL,
    SKIP_LINK_LABEL,
    groupNav,
    leaveTo,
    pageMotion,
    tabsFor,
  } from './shell';
  import { askToSignOut, signingOut } from './sign-out.svelte';

  interface Props {
    children: Snippet;
    /** The topbar's right-hand slot (S43: the notifications bell). */
    topbarEnd?: Snippet;
    /** A nav item's count, by surface — NavItem's badge slot. */
    navBadge?: Snippet<[Surface]>;
  }

  let { children, topbarEnd, navBadge }: Props = $props();

  const uid = $props.id();
  const sidebarId = `${uid}-nav`;

  /** States the guard turns away (#lib/auth/guard accessTarget). */
  const TURNED_AWAY: ReadonlySet<SessionStatus> = new Set([
    'signed-out',
    'needs-mfa',
    'needs-enroll',
    'forbidden',
  ]);

  const status = $derived(session.status);
  /** Keeps the error screen (and its button's spinner) up while Retry runs. */
  let retrying = $state(false);

  const compactQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? new MediaQuery(COMPACT_QUERY)
      : null;
  /** ≤900px: the phone layout — tab bar, compact topbar, no sidebar. */
  const compact = $derived(compactQuery?.current ?? false);

  const sections = $derived(groupNav(perms.nav));
  const tabs = $derived(tabsFor(perms.nav, perms.legacy.length > 0));
  const account = $derived({
    name: session.profile?.display_name?.trim() || session.user?.email || 'Tu cuenta',
    role: perms.roleLabel,
    avatarUrl: session.profile?.avatar_url ?? null,
  });
  /** The open page's address (page.url is a read-only view). */
  const here = $derived(new URL(page.url.href));
  const expiredHref = $derived(
    withSignInNotice(accessTarget(here, 'expired') ?? ROUTES.login, 'expired'),
  );

  // A deliberate sign-out leaves by itself (./sign-out).
  $effect(() => {
    if (signingOut.current || !TURNED_AWAY.has(status)) return;
    const target = accessTarget(here, status);
    if (target) leaveTo(target);
  });

  // The panel is gone: so is any menu it had open.
  $effect(() => {
    if (status === 'expired') closeActionSheet();
  });

  // A phone moves the content column like a navigation stack: going deeper
  // slides the page in, coming back slides it out; switching tabs does not
  // move (pageMotion). Only where the browser has view transitions and the
  // user has not asked for less motion — elsewhere the page just swaps.
  onNavigate((navigation) => {
    const from = navigation.from?.url;
    const to = navigation.to?.url;
    if (!from || !to || !compact || prefersReducedMotion.current) return;
    if (typeof document.startViewTransition !== 'function') return;
    const motion = pageMotion(from.pathname, to.pathname, {
      home: ROUTES.home,
      more: ROUTES.more,
      tabs: tabs.tabs.map((tab) => tab.route),
    });
    if (!motion) return;
    const root = document.documentElement;
    root.dataset.pageMotion = motion;
    return new Promise<void>((started) => {
      const transition = document.startViewTransition(async () => {
        started();
        await navigation.complete;
      });
      void transition.finished.finally(() => {
        delete root.dataset.pageMotion;
      });
    });
  });

  /** The phone account menu: the account's own page, the legacy panel, sign out. */
  function openAccountMenu(trigger: HTMLElement): void {
    showActionSheet({
      trigger,
      title: account.name,
      subtitle: account.role,
      actions: [
        // ROUTES are resolved already (#lib/auth/routes).
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        { label: 'Mi cuenta', icon: 'circle-user', onClick: () => goto(ROUTES.account) },
        ...(perms.legacy.length > 0
          ? [
              {
                label: LEGACY_PANEL_LABEL,
                icon: 'arrow-up-right-from-square',
                onClick: () => leaveTo(LEGACY_PANEL_HREF),
              },
            ]
          : []),
        {
          label: LOGOUT_LABEL,
          icon: 'right-from-bracket',
          variant: 'danger',
          onClick: askToSignOut,
        },
      ],
    });
  }

  async function retry(): Promise<void> {
    retrying = true;
    try {
      await session.retry();
    } finally {
      retrying = false;
    }
  }

  /**
   * Focus never rests under the sticky topbar or the phone tab bar (WCAG
   * 2.4.11). Chromium honours scroll-padding when focus moves; WebKit leaves
   * an element that is already on screen where it is, behind a bar or not,
   * though its scrollIntoView honours the padding. So, the frame after focus
   * lands, an element still inside a padded band is brought out. Dialogs float
   * over both bars and are left alone.
   */
  function keepFocusClear(event: FocusEvent): void {
    const target = event.target;
    if (!(target instanceof HTMLElement) || target === event.currentTarget) return;
    if (target.closest('dialog, [role="dialog"], [role="alertdialog"]')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== target) return;
      const root = getComputedStyle(document.documentElement);
      const top = parseFloat(root.scrollPaddingTop) || 0;
      const bottom = window.innerHeight - (parseFloat(root.scrollPaddingBottom) || 0);
      const box = target.getBoundingClientRect();
      if (box.top < top || box.bottom > bottom) target.scrollIntoView({ block: 'nearest' });
    });
  }
</script>

{#if status === 'expired'}
  <ExpiredSession href={expiredHref} />
{:else if status === 'error' || retrying}
  <main class="adm-shell-state" id={CONTENT_ID} tabindex="-1">
    <PageHeader title="No pudimos abrir el panel" />
    <StateError message={session.error?.message} onRetry={retry} />
  </main>
{:else if status === 'ready'}
  <a class="skip-link" href="#{CONTENT_ID}">{SKIP_LINK_LABEL}</a>
  <div class="adm-shell">
    <Topbar
      title={pageTitle.current}
      collapsed={pageTitle.collapsed}
      {account}
      onAccountMenu={openAccountMenu}
      end={topbarEnd}
    />
    {#if !compact}
      <Sidebar
        id={sidebarId}
        {sections}
        pathname={page.url.pathname}
        home={ROUTES.home}
        legacy={perms.legacy.length > 0}
        {account}
        onLogout={askToSignOut}
        loggingOut={signingOut.current}
        badge={navBadge}
      />
    {/if}
    <main class="adm-main" id={CONTENT_ID} tabindex="-1" onfocusin={keepFocusClear}>
      <div class="adm-main__column">{@render children()}</div>
    </main>
    {#if compact}
      <TabBar
        layout={tabs}
        pathname={page.url.pathname}
        home={ROUTES.home}
        more={ROUTES.more}
        badge={navBadge}
      />
    {/if}
  </div>
{:else}
  <main class="adm-shell-state" id={CONTENT_ID} tabindex="-1">
    <StateLoading shape="detail" />
  </main>
{/if}

<style>
  /* The topbar's height, on <html> so the sticky sidebar, the large title and
     scroll-padding-top read one value: anything scrolled or tabbed into view
     stops below the sticky bar, never under it (WCAG 2.4.11). */
  :global(html:has(.adm-shell)) {
    --adm-topbar-h: 3.75rem;
    scroll-padding-top: var(--adm-topbar-h);
  }

  .adm-shell {
    display: grid;
    grid-template-columns: 14.875rem minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    grid-template-areas:
      'top top'
      'side main';
    min-block-size: 100vh;
    min-block-size: 100dvh;
    background: var(--color-bg-light);
  }

  .adm-main {
    grid-area: main;
    min-inline-size: 0;
    /* Pages move in transitions; the bars around them stay (S37b). */
    view-transition-name: adm-content;
  }

  .adm-main__column {
    max-inline-size: 1200px;
    margin-inline: auto;
    padding: var(--pd-md) max(var(--pd-md), env(safe-area-inset-right, 0px)) var(--pd-lg)
      max(var(--pd-md), env(safe-area-inset-left, 0px));
  }

  .adm-shell-state {
    max-inline-size: 40rem;
    margin-inline: auto;
    padding: var(--pd-lg) var(--pd-md);
  }

  @media (max-width: 900px) {
    .adm-shell {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas:
        'top'
        'main';
    }

    /* The fixed tab bar (56px tabs under a 1px rule) and the home indicator
       under it. The column keeps that much room at its end, and
       scroll-padding-bottom stops anything scrolled or tabbed into view above
       the bar (WCAG 2.4.11; keepFocusClear above for WebKit). */
    :global(html:has(.adm-shell)) {
      --adm-tabbar-h: calc(3.5rem + 1px + env(safe-area-inset-bottom, 0px));
      scroll-padding-bottom: var(--adm-tabbar-h);
    }

    .adm-main__column {
      padding-block-end: calc(var(--pd-lg) + var(--adm-tabbar-h));
    }
  }

  @media (max-width: 640px) {
    :global(html:has(.adm-shell)) {
      --adm-topbar-h: 3.5rem;
    }
  }

  /* The stack's push and pop (onNavigate above). The bars hold still; only
     the content column moves, the page underneath drifting a third as far,
     as the platform's navigation stack does. */
  :global(html[data-page-motion]::view-transition-old(root)),
  :global(html[data-page-motion]::view-transition-new(root)) {
    animation: none;
  }

  :global(html[data-page-motion]::view-transition-group(adm-content)) {
    animation-duration: 0.38s;
    animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  }

  :global(html[data-page-motion='push']::view-transition-old(adm-content)) {
    animation: adm-stack-under 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  :global(html[data-page-motion='push']::view-transition-new(adm-content)) {
    animation: adm-stack-in 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  :global(html[data-page-motion='pop']::view-transition-old(adm-content)) {
    animation: adm-stack-in 0.38s cubic-bezier(0.22, 1, 0.36, 1) reverse both;
  }

  :global(html[data-page-motion='pop']::view-transition-new(adm-content)) {
    animation: adm-stack-under 0.38s cubic-bezier(0.22, 1, 0.36, 1) reverse both;
  }

  @keyframes -global-adm-stack-in {
    from {
      transform: translateX(100%);
    }
  }

  @keyframes -global-adm-stack-under {
    to {
      transform: translateX(-30%);
      opacity: 0.6;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    :global(html[data-page-motion]::view-transition-group(*)),
    :global(html[data-page-motion]::view-transition-old(*)),
    :global(html[data-page-motion]::view-transition-new(*)) {
      animation: none;
    }
  }
</style>
