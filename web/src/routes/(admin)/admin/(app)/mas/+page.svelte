<!--
  /admin/mas/ — Más (S37b, D-045). The tab bar's last slot on a phone: every
  place that has no tab of its own, as grouped lists in the nav's group
  order, then the places only the legacy panel serves, then the account.

  The tab bar decides what overflows (tabsFor in the shell's contract), so
  this page and the bar never disagree about where a place lives. It works
  on a desktop too — the URL is a page like any other — where it simply
  repeats the sidebar.

  The legacy panel has no per-section links (its URL parsing only knows the
  sign-in flows), so every legacy row opens the panel itself, by a full page
  load; the footer says so.

  Prerendered as an empty `ssr = false` shell (D-036); rendered only for a
  ready session (the (app) guard and the shell own every other state).
-->
<script lang="ts">
  import { ROUTES } from '#lib/auth/routes.js';
  import ListGroup from '#lib/components/ListGroup.svelte';
  import ListRow from '#lib/components/ListRow.svelte';
  import PageHeader from '#lib/components/admin/shell/PageHeader.svelte';
  import {
    LEGACY_PANEL_HREF,
    LOGOUT_LABEL,
    MORE_LABEL,
    groupNav,
    tabsFor,
  } from '#lib/components/admin/shell/shell.js';
  import { askToSignOut, signingOut } from '#lib/components/admin/shell/sign-out.svelte.js';
  import { perms } from '#lib/stores/perms.svelte.js';

  const LEGACY_HEADING = 'En el panel actual';
  const LEGACY_FOOTER = 'Estas secciones se abren en el panel actual.';

  const layout = $derived(tabsFor(perms.nav, perms.legacy.length > 0));
  const sections = $derived(groupNav(layout.overflow));
</script>

<PageHeader title={MORE_LABEL} />

<div class="more">
  {#each sections as section (section.group)}
    <ListGroup heading={section.group}>
      {#each section.items as item (item.key)}
        <ListRow href={item.route} icon={item.icon} label={item.label} />
      {/each}
    </ListGroup>
  {/each}

  {#if perms.legacy.length > 0}
    <ListGroup heading={LEGACY_HEADING} footer={LEGACY_FOOTER}>
      {#each perms.legacy as surface (surface.key)}
        <ListRow href={LEGACY_PANEL_HREF} external icon={surface.icon} label={surface.label} />
      {/each}
    </ListGroup>
  {/if}

  <ListGroup heading="Cuenta">
    <ListRow href={ROUTES.account} icon="circle-user" label="Mi cuenta" />
    <ListRow
      label={LOGOUT_LABEL}
      icon="right-from-bracket"
      tone="danger"
      busy={signingOut.current}
      onclick={askToSignOut}
    />
  </ListGroup>
</div>

<style>
  /* Each ListGroup spaces itself; the column keeps rows a readable length. */
  .more {
    max-inline-size: 40rem;
  }
</style>
