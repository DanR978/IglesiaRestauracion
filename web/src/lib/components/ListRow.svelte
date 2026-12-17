<!--
  ListRow — one row of a ListGroup (S37b, D-045). A link (`href`), a button
  (`onclick`) or a static row; the whole row is the target (≥44px tall).

    [leading glyph or snippet]  label            value  [trailing] [›]
                                detail

  Rows are separated by a hairline inset past the leading column, as in the
  platform's grouped lists. A navigating row shows a chevron (HIG
  lists-and-tables: feedback "depends on whether selecting the item reveals a
  new view"); a row that leaves the app (`external`) shows the
  leave-the-app glyph instead and opens by a full page load. Pressing gives
  immediate feedback: a tint, no motion.

  `tone="danger"` is for a destructive row (Cerrar sesión): the label takes
  the overdue ink — the words still say what it does.

  Usage:
    <ListRow href={ROUTES.account} icon="circle-user" label="Mi cuenta" />
    <ListRow label="Cerrar sesión" icon="right-from-bracket" tone="danger" onclick={logout} />
    <ListRow label="Ana López" detail="creó un evento" value="14:05">
      {#snippet leading()}<Avatar name="Ana López" decorative />{/snippet}
    </ListRow>
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    /** A second, muted line. */
    detail?: string;
    /** Muted text at the trailing edge (a count, a time, the current choice). */
    value?: string;
    /** Font Awesome solid glyph in a tinted tile at the leading edge (decorative). */
    icon?: string;
    tone?: 'default' | 'danger';
    /** Already resolved. Present → the row is a link. */
    href?: string;
    /** The link leaves the app (the legacy panel): a full page load. */
    external?: boolean;
    /** No href: the row is a button. */
    onclick?: (event: MouseEvent) => void;
    /** A button row that is busy (aria-busy, not clickable). */
    busy?: boolean;
    /** Replaces the icon tile (an Avatar). */
    leading?: Snippet;
    /** Replaces the value (a Switch, a Badge). Not with href/onclick: one target per row. */
    trailing?: Snippet;
    /** Free content under the label line. */
    children?: Snippet;
    class?: string;
  }

  let {
    label,
    detail,
    value,
    icon,
    tone = 'default',
    href,
    external = false,
    onclick,
    busy = false,
    leading,
    trailing,
    children,
    class: className = '',
  }: Props = $props();
</script>

{#snippet body()}
  {#if leading}
    <span class="ird-list-row__leading">{@render leading()}</span>
  {:else if icon}
    <span class="ird-list-row__icon"><Icon name={icon} /></span>
  {/if}
  <span class="ird-list-row__text">
    <span class="ird-list-row__label">{label}</span>
    {#if detail}<span class="ird-list-row__detail">{detail}</span>{/if}
    {#if children}{@render children()}{/if}
  </span>
  {#if trailing}
    <span class="ird-list-row__trailing">{@render trailing()}</span>
  {:else if value}
    <span class="ird-list-row__value">{value}</span>
  {/if}
  {#if href}
    <span class="ird-list-row__chevron">
      <Icon name={external ? 'arrow-up-right-from-square' : 'chevron-right'} />
    </span>
  {/if}
{/snippet}

<li
  class={[
    'ird-list-row',
    tone === 'danger' && 'ird-list-row--danger',
    (leading || icon) && 'ird-list-row--inset',
    className,
  ]}
>
  {#if href}
    <!-- Resolved by the caller (ROUTES / the registry) or the legacy panel's root URL. -->
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
    <a class="ird-list-row__target" {href} rel={external ? 'external' : undefined}>
      {@render body()}
    </a>
  {:else if onclick}
    <button
      type="button"
      class="ird-list-row__target"
      aria-busy={busy || undefined}
      disabled={busy}
      {onclick}
    >
      {@render body()}
    </button>
  {:else}
    <div class="ird-list-row__target ird-list-row__target--static">{@render body()}</div>
  {/if}
</li>

<style>
  .ird-list-row {
    position: relative;
  }

  /* The hairline between rows, inset past the leading column. The row before
     is another instance of this component, so the compiler cannot see it. */
  :global(.ird-list-row) + .ird-list-row::before {
    content: '';
    position: absolute;
    inset-block-start: 0;
    inset-inline: var(--pd-sm, 1rem) 0;
    border-block-start: 1px solid rgba(127, 127, 127, 0.2);
  }

  :global(.ird-list-row--inset) + .ird-list-row--inset::before {
    inset-inline-start: calc(var(--pd-sm, 1rem) + 2rem + 0.75rem);
  }

  .ird-list-row__target {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    inline-size: 100%;
    min-block-size: 3rem;
    padding: 0.6rem var(--pd-sm, 1rem);
    border: 0;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    text-align: start;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }

  a.ird-list-row__target,
  button.ird-list-row__target {
    cursor: pointer;
  }

  @media (hover: hover) {
    a.ird-list-row__target:hover,
    button.ird-list-row__target:hover:not(:disabled) {
      background: rgba(127, 127, 127, 0.08);
    }
  }

  a.ird-list-row__target:active,
  button.ird-list-row__target:active:not(:disabled) {
    background: rgba(127, 127, 127, 0.16);
  }

  .ird-list-row__target:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }

  button.ird-list-row__target:disabled {
    cursor: progress;
    opacity: 0.6;
  }

  .ird-list-row__icon {
    display: inline-flex;
    flex: 0 0 2rem;
    align-items: center;
    justify-content: center;
    block-size: 2rem;
    border-radius: var(--radius-sm);
    background: rgba(127, 127, 127, 0.14);
    color: var(--color-text);
    font-size: var(--fs-sm);
  }

  .ird-list-row__leading {
    display: inline-flex;
    flex: 0 0 auto;
  }

  .ird-list-row__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.1rem;
    min-inline-size: 0;
  }

  .ird-list-row__label {
    font-size: var(--fs-base);
    font-weight: var(--fw-medium);
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .ird-list-row__detail {
    color: var(--color-muted);
    font-size: var(--fs-sm);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .ird-list-row__value {
    flex-shrink: 0;
    color: var(--color-muted);
    font-size: var(--fs-sm);
    font-variant-numeric: tabular-nums;
  }

  .ird-list-row__trailing {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
  }

  .ird-list-row__chevron {
    flex-shrink: 0;
    color: var(--color-muted);
    font-size: var(--fs-xs);
  }

  .ird-list-row--danger .ird-list-row__label,
  .ird-list-row--danger .ird-list-row__icon {
    color: var(--status-overdue);
  }

  .ird-list-row--danger .ird-list-row__icon {
    background: var(--status-overdue-bg);
  }
</style>
