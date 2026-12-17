<!--
  TabBar — the admin's phone navigation (S37b, D-045). At ≤900px it replaces
  the sidebar: a bar fixed to the bottom of the screen, always visible, with
  up to five tabs — the account's most-used places (shell.ts tabsFor), and
  "Más" in the last slot when there are more places than fit or places the
  legacy panel still serves. Tabs only navigate (HIG tab-bars: "Use a tab bar
  to support navigation, not to provide actions").

  Each tab is a link: a filled glyph over one word, aria-current="page" on
  the open one (also shown by weight and the slate ink, never colour alone).
  Their code is fetched as soon as the bar renders
  (data-sveltekit-preload-code="eager"), so switching tabs never waits on a
  download. Tapping the open tab scrolls its page back to the top, as a
  native tab bar does.

  The bar sits on the floating functional layer: a translucent surface with
  a blur behind it, solid under "Reducir transparencia" and where
  backdrop-filter is missing. It pads itself by the home-indicator inset
  (env(safe-area-inset-bottom)); the shell reserves that height under the
  content so the last row is never hidden behind it.

  Usage (AdminShell):
    <TabBar {layout} pathname={page.url.pathname} home={ROUTES.home} more={ROUTES.more} />
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Surface } from '#lib/auth/surfaces.js';
  import Icon from '#lib/components/Icon.svelte';
  import {
    MORE_ICON,
    MORE_LABEL,
    TAB_BAR_LABEL,
    isCurrentRoute,
    tabLabel,
    type TabLayout,
  } from './shell';

  interface Props {
    layout: TabLayout;
    /** The open page's pathname, for aria-current. */
    pathname: string;
    /** Inicio's resolved route: current only on itself. */
    home: string;
    /** The Más page's resolved route. */
    more: string;
    /** A tab's count (S43: the bell's unread number on a tab). */
    badge?: Snippet<[Surface]>;
  }

  let { layout, pathname, home, more, badge }: Props = $props();

  const moreCurrent = $derived(
    pathname === more ||
      layout.overflow.some((entry) => isCurrentRoute(entry.route, pathname, home)),
  );

  /** A tap on the tab that is already open: back to the top of its page. */
  function toTop(event: MouseEvent, current: boolean): void {
    if (!current || event.button !== 0 || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  }
</script>

<!-- Routes come resolved from ROUTES / the surface registry. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<nav class="adm-tabbar" aria-label={TAB_BAR_LABEL} data-sveltekit-preload-code="eager">
  <ul class="adm-tabbar__list">
    {#each layout.tabs as tab (tab.key)}
      {@const current = isCurrentRoute(tab.route, pathname, home)}
      <li class="adm-tabbar__item">
        <a
          class="adm-tabbar__tab"
          href={tab.route}
          aria-current={current ? 'page' : undefined}
          onclick={(event) => toTop(event, current)}
        >
          <span class="adm-tabbar__icon">
            <Icon name={tab.icon} />
            {#if badge}<span class="adm-tabbar__badge">{@render badge(tab)}</span>{/if}
          </span>
          <span class="adm-tabbar__label">{tabLabel(tab)}</span>
        </a>
      </li>
    {/each}
    {#if layout.more}
      <li class="adm-tabbar__item">
        <a
          class="adm-tabbar__tab"
          href={more}
          aria-current={moreCurrent ? 'page' : undefined}
          onclick={(event) => toTop(event, pathname === more)}
        >
          <span class="adm-tabbar__icon"><Icon name={MORE_ICON} /></span>
          <span class="adm-tabbar__label">{MORE_LABEL}</span>
        </a>
      </li>
    {/if}
  </ul>
</nav>

<!-- eslint-enable svelte/no-navigation-without-resolve -->

<style>
  .adm-tabbar {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: var(--z-menu);
    padding-block-end: env(safe-area-inset-bottom, 0px);
    padding-inline: env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px);
    border-block-start: 1px solid rgba(127, 127, 127, 0.22);
    background: var(--color-surface);
    /* Its own layer in page transitions: the bar stays put while pages move. */
    view-transition-name: adm-tabbar;
  }

  @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .adm-tabbar {
      /* Mostly opaque: at 82% large bold figures under the bar read through
         its labels, in dark mode above all. */
      background: color-mix(in srgb, var(--color-surface) 92%, transparent);
      -webkit-backdrop-filter: saturate(180%) blur(24px);
      backdrop-filter: saturate(180%) blur(24px);
    }
  }

  @media (prefers-reduced-transparency: reduce) {
    .adm-tabbar {
      background: var(--color-surface);
      -webkit-backdrop-filter: none;
      backdrop-filter: none;
    }
  }

  .adm-tabbar__list {
    display: flex;
    max-inline-size: 40rem;
    margin: 0 auto;
    padding: 0;
    list-style: none;
  }

  .adm-tabbar__item {
    flex: 1 1 0;
    min-inline-size: 0;
  }

  /* 56px tall, the whole cell is the target (≥44×44). */
  .adm-tabbar__tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    min-block-size: 3.5rem;
    padding: 0.35rem 0.25rem 0.3rem;
    color: var(--color-muted);
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }

  .adm-tabbar__icon {
    position: relative;
    display: inline-flex;
    font-size: 1.25rem;
    line-height: 1;
  }

  .adm-tabbar__badge {
    position: absolute;
    inset-block-start: -0.35rem;
    inset-inline-start: 70%;
  }

  .adm-tabbar__label {
    max-inline-size: 100%;
    overflow: hidden;
    font-size: var(--fs-xs);
    font-weight: var(--fw-medium);
    line-height: 1.1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .adm-tabbar__tab[aria-current='page'] {
    color: var(--color-accent-ink);
  }

  .adm-tabbar__tab[aria-current='page'] .adm-tabbar__label {
    font-weight: var(--fw-bold);
  }

  /* Touch feedback: immediate, no motion (HIG motion: none on frequent interactions). */
  .adm-tabbar__tab:active .adm-tabbar__icon {
    opacity: 0.6;
  }

  .adm-tabbar__tab:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -4px;
    border-radius: var(--radius-sm);
  }
</style>
