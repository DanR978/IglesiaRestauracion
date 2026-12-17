<!--
  Sidebar — the admin's navigation on a wide screen (S37; desktop-only since
  S37b). Retires legacy #admNav (shell.css). At ≤900px the shell renders the
  TabBar instead — the phone layout has no drawer (D-045).

  A 238px column under the topbar, sticky, its nav scrolling on its own and
  the account pinned to its foot. The nav: ported surfaces grouped
  (perms.nav), each a link with aria-current="page" when open, then ONE
  "Abrir panel actual" link to the legacy panel for everything else (D-036),
  described by its hint.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Surface } from '#lib/auth/surfaces.js';
  import Icon from '#lib/components/Icon.svelte';
  import AccountFooter from './AccountFooter.svelte';
  import NavGroup from './NavGroup.svelte';
  import NavItem from './NavItem.svelte';
  import {
    LEGACY_PANEL_HINT,
    LEGACY_PANEL_HREF,
    LEGACY_PANEL_LABEL,
    NAV_LABEL,
    isCurrentRoute,
    type NavSection,
  } from './shell';

  interface Props {
    id: string;
    sections: readonly NavSection[];
    /** The open page's pathname, for aria-current. */
    pathname: string;
    /** Inicio's resolved route: it is current only on itself. */
    home: string;
    /** Show "Abrir panel actual" — the account has surfaces only the legacy panel serves. */
    legacy: boolean;
    account: { name: string; role: string; avatarUrl: string | null };
    onLogout: () => void;
    loggingOut?: boolean;
    /** A nav item's count (NavItem's badge slot). */
    badge?: Snippet<[Surface]>;
  }

  let {
    id,
    sections,
    pathname,
    home,
    legacy,
    account,
    onLogout,
    loggingOut = false,
    badge,
  }: Props = $props();

  const hintId = $props.id();
</script>

<div {id} class="adm-sidebar">
  <nav class="adm-sidebar__nav" aria-label={NAV_LABEL}>
    {#each sections as section (section.group)}
      <NavGroup label={section.group}>
        {#each section.items as item (item.key)}
          {#snippet itemBadge()}{@render badge?.(item)}{/snippet}
          <NavItem
            href={item.route}
            label={item.label}
            icon={item.icon}
            current={isCurrentRoute(item.route, pathname, home)}
            badge={badge ? itemBadge : undefined}
          />
        {/each}
      </NavGroup>
    {/each}

    {#if legacy}
      <div class="adm-sidebar__legacy">
        <!-- The legacy panel is outside the app (and its base path): a full
             page load, never the client router — rel="external". -->
        <a
          class="adm-sidebar__legacy-link"
          href={LEGACY_PANEL_HREF}
          rel="external"
          aria-describedby={hintId}
        >
          <span class="adm-sidebar__legacy-icon"><Icon name="arrow-up-right-from-square" /></span>
          <span>{LEGACY_PANEL_LABEL}</span>
        </a>
        <p class="adm-sidebar__legacy-hint" id={hintId}>{LEGACY_PANEL_HINT}</p>
      </div>
    {/if}
  </nav>

  <AccountFooter
    name={account.name}
    role={account.role}
    avatarUrl={account.avatarUrl}
    {onLogout}
    busy={loggingOut}
  />
</div>

<style>
  /* A column of the shell's grid, sticky under the topbar. */
  .adm-sidebar {
    position: sticky;
    top: var(--adm-topbar-h);
    grid-area: side;
    display: flex;
    flex-direction: column;
    align-self: start;
    block-size: calc(100vh - var(--adm-topbar-h));
    block-size: calc(100dvh - var(--adm-topbar-h));
    border-inline-end: 1px solid rgba(127, 127, 127, 0.18);
    background: var(--color-surface);
    color: var(--color-text);
  }

  .adm-sidebar__nav {
    flex: 1;
    min-block-size: 0;
    padding: 0.9rem 0.8rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .adm-sidebar__legacy {
    margin-block-start: 0.85rem;
    padding-block-start: 0.85rem;
    border-block-start: 1px solid rgba(127, 127, 127, 0.18);
  }

  .adm-sidebar__legacy-link {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    min-block-size: 2.5rem;
    padding: 0.45rem 0.75rem;
    border-radius: var(--radius-sm);
    color: var(--color-text);
    font-size: var(--fs-sm);
    font-weight: var(--fw-medium);
    text-decoration: none;
    transition: background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .adm-sidebar__legacy-icon {
    display: inline-flex;
    flex: 0 0 1.125rem;
    justify-content: center;
    color: var(--color-muted);
    font-size: var(--fs-sm);
  }

  @media (hover: hover) {
    .adm-sidebar__legacy-link:hover {
      background: rgba(127, 127, 127, 0.12);
    }
  }

  .adm-sidebar__legacy-link:active {
    background: rgba(127, 127, 127, 0.18);
  }

  /* Aligned with the link's words: past the icon column and its gap. */
  .adm-sidebar__legacy-hint {
    margin: 0.15rem 0 0;
    padding-inline: calc(0.75rem + 1.125rem + 0.7rem) 0.75rem;
    color: var(--color-muted);
    font-size: var(--fs-xs);
    line-height: 1.4;
  }

  @media (prefers-reduced-motion: reduce) {
    .adm-sidebar__legacy-link {
      transition: none;
    }
  }
</style>
