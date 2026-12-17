<!--
  ListGroup — an inset grouped list (S37b, D-045): a small heading, a rounded
  panel of rows separated by hairlines, and an optional footer note — the
  platform's grouped list style (HIG lists-and-tables › Style: "the grouped
  style uses headers, footers, and additional space to separate groups of
  data"). Its rows are ListRow.

  The heading is a real heading (h2 by default) and names the list. `sticky`
  keeps it under the top bar while its rows scroll — the day headings of a
  long log.

  Usage:
    <ListGroup heading="Sitio público" footer="Los cambios se aplican al instante.">
      <ListRow label="Modo mantenimiento" … />
    </ListGroup>
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    /** The group's name: small, above the panel. */
    heading?: string;
    headingLevel?: 2 | 3 | 4;
    /** Keep the heading pinned under the top bar while the rows scroll. */
    sticky?: boolean;
    /** One muted note under the panel. */
    footer?: string;
    /** ListRow children. */
    children: Snippet;
    /** Replaces the footer text (e.g. a "Cargar más" button). */
    after?: Snippet;
    class?: string;
  }

  let {
    heading,
    headingLevel = 2,
    sticky = false,
    footer,
    children,
    after,
    class: className = '',
  }: Props = $props();

  const uid = $props.id();
  const headingId = `list-${uid}-heading`;
  const footerId = `list-${uid}-footer`;
</script>

<section
  class={['ird-list-group', sticky && 'ird-list-group--sticky', className]}
  aria-labelledby={heading ? headingId : undefined}
>
  <!-- Three plain tags, not <svelte:element>: a dynamic element with a dynamic
       attribute compiles to Svelte's attribute-spreading runtime, which then
       ships in the chunk every page loads (box 17). -->
  {#if heading && headingLevel === 2}
    <h2 class="ird-list-group__heading" id={headingId}>{heading}</h2>
  {:else if heading && headingLevel === 3}
    <h3 class="ird-list-group__heading" id={headingId}>{heading}</h3>
  {:else if heading}
    <h4 class="ird-list-group__heading" id={headingId}>{heading}</h4>
  {/if}
  <ul class="ird-list-group__panel" aria-describedby={footer ? footerId : undefined}>
    {@render children()}
  </ul>
  {#if footer}
    <p class="ird-list-group__footer" id={footerId}>{footer}</p>
  {/if}
  {#if after}{@render after()}{/if}
</section>

<style>
  .ird-list-group {
    margin-block-end: var(--mg-md);
  }

  .ird-list-group__heading {
    margin: 0 0 0.4rem;
    padding-inline: var(--pd-sm, 1rem);
    color: var(--color-muted);
    font-size: var(--fs-sm);
    font-weight: var(--fw-semibold);
    line-height: 1.3;
  }

  .ird-list-group--sticky .ird-list-group__heading {
    position: sticky;
    top: var(--adm-topbar-h, 0px);
    z-index: 1;
    margin-inline: calc(-1 * var(--pd-xs, 0.5rem));
    padding-block: 0.45rem;
    padding-inline: calc(var(--pd-sm, 1rem) + var(--pd-xs, 0.5rem));
    background: var(--color-bg-light);
  }

  .ird-list-group__panel {
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid rgba(127, 127, 127, 0.18);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    list-style: none;
  }

  .ird-list-group__footer {
    margin: 0.45rem 0 0;
    padding-inline: var(--pd-sm, 1rem);
    color: var(--color-muted);
    font-size: var(--fs-sm);
    line-height: 1.45;
  }
</style>
