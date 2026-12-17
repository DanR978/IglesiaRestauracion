// S37b — ListGroup + ListRow, the inset grouped list: a named section whose
// heading labels it and whose footer describes the rows; each row is one
// target — a link (a chevron; the leave-the-app glyph and a full page load
// when external), a button (busy: disabled and aria-busy) or a static row
// with a value — and a danger row says what it does in words, not only ink.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import ListHarness from './fixtures/ListHarness.svelte';

describe('ListGroup', () => {
  it('is a section named by its heading, the list described by the footer', () => {
    render(ListHarness);

    const section = screen.getByRole('region', { name: 'Cuenta' });
    expect(within(section).getByRole('heading', { level: 2, name: 'Cuenta' })).toBeInTheDocument();
    const list = within(section).getByRole('list');
    expect(list).toHaveAccessibleDescription('Los cambios se guardan al instante.');
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
  });

  it('pins its heading under the top bar when asked', () => {
    render(ListHarness, { props: { sticky: true } });

    expect(screen.getByRole('region', { name: 'Cuenta' })).toHaveClass('ird-list-group--sticky');
  });
});

describe('ListRow', () => {
  it('a link row is one link, with its detail and a chevron', () => {
    render(ListHarness);

    const link = screen.getByRole('link', { name: /^Mi cuenta\s*Perfil y seguridad$/ });
    expect(link).toHaveAttribute('href', '/admin/cuenta/');
    expect(link).not.toHaveAttribute('rel');
    expect(link.querySelector('.ird-list-row__chevron')).not.toBeNull();
  });

  it('an external row leaves by a full page load', () => {
    render(ListHarness);

    expect(screen.getByRole('link', { name: 'Panel actual' })).toHaveAttribute('rel', 'external');
  });

  it('a button row runs its action; busy, it is disabled and says so', async () => {
    const onpress = vi.fn();
    const { rerender } = render(ListHarness, { props: { onpress } });

    await fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(onpress).toHaveBeenCalledTimes(1);

    await rerender({ onpress, busy: true });
    const busy = screen.getByRole('button', { name: 'Actualizar' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
  });

  it('a static row is no target, and shows its value', () => {
    render(ListHarness);

    const row = screen.getByText('Versión').closest('li') as HTMLElement;
    expect(within(row).queryByRole('link')).toBeNull();
    expect(within(row).queryByRole('button')).toBeNull();
    expect(row).toHaveTextContent('1.0');
  });

  it('a danger row keeps its words: the label says what it does', () => {
    render(ListHarness);

    const button = screen.getByRole('button', { name: 'Cerrar sesión' });
    expect(button.closest('li')).toHaveClass('ird-list-row--danger');
  });

  it('a trailing control stays its own target', () => {
    render(ListHarness);

    const row = screen.getByRole('switch', { name: 'Modo mantenimiento' }).closest('li');
    expect(within(row as HTMLElement).queryByRole('button')).toBeNull();
    expect(within(row as HTMLElement).queryByRole('link')).toBeNull();
  });
});
