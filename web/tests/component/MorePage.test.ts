// S37b — Más (/admin/mas/), the tab bar's last slot on a phone: the places
// without a tab, grouped as the nav groups them and in the same split the
// tab bar makes (tabsFor), then the places only the legacy panel serves —
// each opening the panel by a full page load, as the footer says — then the
// account, whose Cerrar sesión asks first. The S38 stores are stand-ins
// (fixtures/shell-stores); base '' (the $app/paths stub).
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SURFACES, type Surface } from '#lib/auth/surfaces.js';
import ConfirmHost from '#lib/components/ConfirmHost.svelte';
import { confirmState } from '#lib/stores/confirm.svelte.js';
import MorePage from '../../src/routes/(admin)/admin/(app)/mas/+page.svelte';

const stores = vi.hoisted(async () => import('./fixtures/shell-stores.svelte'));

vi.mock('#lib/stores/session.svelte.js', async () => (await stores).sessionModule);
vi.mock('#lib/stores/perms.svelte.js', async () => (await stores).permsModule);

const { resetShell } = await stores;

/** The registry as if every surface were ported. */
const ALL_PORTED: Surface[] = SURFACES.map((s) => ({
  ...s,
  ported: true,
  route: s.key === 'inicio' ? '/admin/' : `/admin/${s.key}/`,
}));

const groups = () =>
  screen.getAllByRole('region').map((region) => ({
    heading: within(region).getByRole('heading').textContent?.trim(),
    rows: within(region)
      .getAllByRole('listitem')
      .map((li) => li.textContent?.trim()),
  }));

beforeEach(() => {
  resetShell({ nav: SURFACES.filter((s) => s.ported), legacy: SURFACES.filter((s) => !s.ported) });
});

afterEach(() => {
  confirmState.cancelAll();
});

describe('Más', () => {
  it('titles the page "Más"', () => {
    render(MorePage);

    expect(screen.getByRole('heading', { level: 1, name: 'Más' })).toBeInTheDocument();
    expect(document.title).toBe('Más · Panel · Iglesia Restauración Divina');
  });

  it('lists what the tab bar has no room for, by nav group, then the account', () => {
    resetShell({ nav: ALL_PORTED, legacy: [] });
    render(MorePage);

    expect(groups()).toEqual([
      { heading: 'Principal', rows: ['Analíticas'] },
      { heading: 'Eventos', rows: ['Próximos'] },
      { heading: 'Comunidad', rows: ['Discipulado', 'Galería', 'Líderes', 'Ministerios'] },
      { heading: 'Administración', rows: ['Usuarios', 'Actividad', 'Configuración'] },
      { heading: 'Cuenta', rows: ['Mi cuenta', 'Cerrar sesión'] },
    ]);
    expect(screen.getByRole('link', { name: 'Galería' })).toHaveAttribute(
      'href',
      '/admin/galeria/',
    );
    // Nothing that has a tab of its own.
    expect(screen.queryByRole('link', { name: 'Tesorería' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'En el panel actual' })).toBeNull();
  });

  it('lists the places still in the legacy panel, each opening it by a full page load', () => {
    render(MorePage);

    const legacy = screen.getByRole('region', { name: 'En el panel actual' });
    expect(within(legacy).getByRole('list')).toHaveAccessibleDescription(
      'Estas secciones se abren en el panel actual.',
    );
    const links = within(legacy).getAllByRole('link');
    expect(links.map((a) => a.textContent?.trim())).toEqual(
      SURFACES.filter((s) => !s.ported).map((s) => s.label),
    );
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/admin/');
      expect(link).toHaveAttribute('rel', 'external');
    }
  });

  it('Cerrar sesión asks first', async () => {
    render(MorePage);
    render(ConfirmHost);

    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('dialog', { name: '¿Cerrar sesión?' })).toBeInTheDocument();
  });

  it('Mi cuenta links to the account page', () => {
    render(MorePage);

    expect(screen.getByRole('link', { name: 'Mi cuenta' })).toHaveAttribute(
      'href',
      '/admin/cuenta/',
    );
  });
});
