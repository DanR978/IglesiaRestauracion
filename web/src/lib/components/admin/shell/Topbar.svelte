<!--
  Topbar — the admin's top bar (S37; the phone layout is S37b, D-045).
  Retires legacy .topbar (shell.css): solid --color-dark with light ink,
  sticky at --z-menu, 60px (56px at ≤640px — the shell sets --adm-topbar-h).
  No brand dot (PORT-DEBT S37).

  Desktop: the church's name; the page's own h1 carries the title and the
  sidebar's foot carries the account.

  ≤900px, the phone app: the open page's title, centred, appears only once
  the page's large title has scrolled under the bar (page-title store
  `collapsed`) — at the top of a page the large title says it already. It
  repeats the h1, so it is hidden from assistive tech. On the trailing edge,
  the account: the person's avatar as a button that opens the account menu
  (Mi cuenta, the legacy panel, Cerrar sesión), as the platform's own apps do.

  `end` is the right-hand slot (S43 puts the notifications bell there).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Avatar from '#lib/components/Avatar.svelte';
  import { ACCOUNT_MENU_LABEL, CHURCH_NAME } from './shell';

  interface Props {
    /** The open page's title, shown on a phone once its large title scrolled away. */
    title: string;
    /** The large title is out of view. */
    collapsed: boolean;
    account: { name: string; avatarUrl: string | null };
    /** The phone account button was pressed; it is the menu's anchor. */
    onAccountMenu: (trigger: HTMLElement) => void;
    end?: Snippet;
  }

  let { title, collapsed, account, onAccountMenu, end }: Props = $props();
</script>

<header class="adm-topbar">
  <span class="adm-topbar__brand">{CHURCH_NAME}</span>
  <span class={['adm-topbar__title', collapsed && 'is-shown']} aria-hidden="true">{title}</span>
  <div class="adm-topbar__end">
    {#if end}{@render end()}{/if}
    <!-- Named by hidden text, not aria-label: the initials drawn in the disc
         are visible text, and a label that does not contain them fails
         WCAG 2.5.3 (Label in Name). -->
    <button
      type="button"
      class="adm-topbar__account"
      aria-haspopup="menu"
      onclick={(event) => onAccountMenu(event.currentTarget)}
    >
      <Avatar name={account.name} src={account.avatarUrl} size={36} decorative />
      <span class="sr-only">{ACCOUNT_MENU_LABEL}</span>
    </button>
  </div>
</header>

<style>
  .adm-topbar {
    position: sticky;
    top: 0;
    z-index: var(--z-menu);
    grid-area: top;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-inline-size: 0;
    block-size: var(--adm-topbar-h);
    padding-inline: max(var(--pd-md), env(safe-area-inset-left, 0px))
      max(var(--pd-md), env(safe-area-inset-right, 0px));
    background: var(--color-dark);
    color: var(--color-white);
    view-transition-name: adm-topbar;
  }

  .adm-topbar__brand,
  .adm-topbar__title {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .adm-topbar__brand {
    font-size: var(--fs-sm);
    font-weight: var(--fw-semibold);
    letter-spacing: 0.02em;
  }

  .adm-topbar__title {
    display: none;
    font-size: var(--fs-md);
    font-weight: var(--fw-semibold);
  }

  .adm-topbar__end {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.5rem;
    margin-inline-start: auto;
  }

  /* The account lives in the sidebar's foot on a desktop. */
  .adm-topbar__account {
    display: none;
  }

  @media (max-width: 900px) {
    .adm-topbar {
      justify-content: center;
    }

    .adm-topbar__brand {
      display: none;
    }

    /* Centred between the edges, whatever sits at the trailing end. */
    .adm-topbar__title {
      display: block;
      position: absolute;
      inset-inline: 4.5rem;
      text-align: center;
      opacity: 0;
    }

    .adm-topbar__title.is-shown {
      opacity: 1;
    }

    .adm-topbar__account {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: 44px;
      block-size: 44px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }

    .adm-topbar__account:active {
      opacity: 0.7;
    }

    .adm-topbar__account:focus-visible {
      outline: 2px solid var(--color-white);
      outline-offset: 1px;
    }
  }

  @media (max-width: 900px) and (prefers-reduced-motion: no-preference) {
    .adm-topbar__title {
      transition: opacity 0.18s cubic-bezier(0.22, 1, 0.36, 1);
    }
  }
</style>
