<!--
  Test fixture (S37b): a ListGroup of ListRows, one of each kind — a link,
  an external link, a button, a busy button, a static row with a value, a
  danger row and a row with a trailing control — so a test reads them as a
  page would render them.
-->
<script lang="ts">
  import ListGroup from '#lib/components/ListGroup.svelte';
  import ListRow from '#lib/components/ListRow.svelte';

  interface Props {
    onpress?: () => void;
    busy?: boolean;
    sticky?: boolean;
  }

  let { onpress = () => {}, busy = false, sticky = false }: Props = $props();
</script>

<ListGroup heading="Cuenta" footer="Los cambios se guardan al instante." {sticky}>
  <ListRow href="/admin/cuenta/" icon="circle-user" label="Mi cuenta" detail="Perfil y seguridad" />
  <ListRow href="/admin/" external icon="arrow-up-right-from-square" label="Panel actual" />
  <ListRow label="Actualizar" icon="rotate" onclick={onpress} {busy} />
  <ListRow label="Versión" value="1.0" />
  <ListRow label="Cerrar sesión" icon="right-from-bracket" tone="danger" onclick={onpress} />
  <ListRow label="Modo mantenimiento">
    {#snippet trailing()}<input
        type="checkbox"
        role="switch"
        aria-label="Modo mantenimiento"
      />{/snippet}
  </ListRow>
</ListGroup>
