// A team's Brand (liveworkspace/docs/specs/004-index/one-explorer.md "Brand, in Assets", Work Tracker 1720): a kind of
// the team's Assets folder where the host can read a team's kit, after Images, Shapes and Walkthroughs, at its own
// address, the older `tab=brand` landing there too; its admins edit the kit and save it; a member reads it.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrandKit, BrandKitAnswer } from '@liveworkspace/settings/brand-kit';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import type { GalleryHost, SpaceLibraryHosts } from '../../library/types';
import { teamChanges } from '../../data/teamChanges';
import { Explorer } from '../../explorer/Explorer';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';

const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: null, dark: null },
  colours: [{ name: 'Navy', hex: '#1e3a5f', role: 'primary' }],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: false,
};

const details = (role: 'admin' | 'member'): TeamDetails => ({
  team: { id: 't1', name: 'Design', organisation: null, myRole: role, myMemberId: 'm1' },
  members: [
    { id: 'm1', userId: 'user_me', email: 'me@x.test', name: 'Sam Doe', role, status: 'joined' },
  ],
  inviteLink: null,
});

function host(role: 'admin' | 'member', brand = true) {
  let answer: BrandKitAnswer = { kit: KIT, canEdit: role === 'admin' };
  const ok = <T,>(value: T) => ({ ok: true as const, value });
  const h = {
    myTeams: vi.fn(async () => ({
      teams: [{ id: 't1', name: 'Design', memberCount: 1 }],
      invitations: [],
    })),
    team: vi.fn(async () => details(role)),
    ...(brand
      ? {
          brandKit: vi.fn(async () => ok(answer)),
          saveBrandKit: vi.fn(async (_t: string, kit: BrandKit | null) => {
            answer = { ...answer, kit };
            return ok(answer);
          }),
        }
      : {}),
  } as unknown as TeamsHost;
  return h;
}

const gallery = (): GalleryHost => ({
  list: vi.fn(async () => []),
  usage: vi.fn(async () => ({ uses: {}, unchecked: new Set<string>() })),
  imageBlob: vi.fn(async () => new Blob()),
  remove: vi.fn(async () => {}),
});

function page(
  view: ExplorerView,
  teamsHost: TeamsHost,
  spaces?: (team: string | null) => SpaceLibraryHosts,
) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="livedocuments"
      // Something in the team's Trash, so its Trash tab shows (Work Tracker 1716).
      client={
        createFakeIndex({
          items: [
            makeItem(1, { teamId: 't1' }),
            makeItem(9, { teamId: 't1', title: 'Binned', trashedAt: Date.now() - 1000 }),
          ],
        }).client
      }
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={teamsHost}
      {...(spaces ? { spaces } : {})}
    />,
  );
  return onNavigate;
}

const tabsOf = () =>
  [...document.querySelectorAll<HTMLElement>('[data-space-tab]:not([hidden])')].map(
    (t) => t.dataset.spaceTab,
  );
const kindsOf = () =>
  [...document.querySelectorAll<HTMLElement>('[data-asset-kind]')].map((k) => k.dataset.assetKind);

describe('a team’s Brand, in its Assets folder', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => teamChanges.reset());

  it('is the folder’s last kind and no tab of its own; Assets unfolds to Images and Brand', async () => {
    const onNavigate = page({ kind: 'team', id: 't1' }, host('member'), (team) =>
      team ? { gallery: gallery() } : {},
    );
    expect(await screen.findByText('Item 1')).toBeTruthy();
    // No Brand tab in the strip: Brand is a kind of the folder.
    expect(tabsOf()).toEqual(['files', 'dashboard', 'assets', 'vault', 'trash', 'admin', 'people']);
    expect(kindsOf()).toEqual(['gallery', 'brand']);
    expect(document.querySelector('[data-space-tab="brand"]')).toBeNull();
    // The chip unfolds the folder (owner, 2026-12-12); a kind opens its page.
    fireEvent.click(screen.getByRole('tab', { name: 'Assets' }));
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Images' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'gallery', team: 't1' },
      '/explorer/images?team=t1',
    );
  });

  it('makes the folder where the host keeps no other kind, Brand alone in it', async () => {
    const onNavigate = page({ kind: 'team', id: 't1' }, host('member'));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(tabsOf()).toEqual(['files', 'dashboard', 'assets', 'vault', 'trash', 'admin', 'people']);
    expect(kindsOf()).toEqual(['brand']);
    fireEvent.click(screen.getByRole('tab', { name: 'Assets' }));
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Brand' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'brand' },
      '/explorer/team?id=t1&tab=assets&kind=brand',
    );
  });

  it('opens with the folder open at Brand, selected, and another kind moves the page', async () => {
    const onNavigate = page({ kind: 'team', id: 't1', tab: 'brand' }, host('member'), (team) =>
      team ? { gallery: gallery() } : {},
    );
    expect(await screen.findByText('Admins edit · everyone uses')).toBeTruthy();
    const brand = screen.getByRole('tab', { name: 'Brand' });
    expect(brand.getAttribute('aria-selected')).toBe('true');
    expect(brand.closest('[inert]')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Assets' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(
      'space-tab-assets-brand',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Images' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'gallery', team: 't1' },
      '/explorer/images?team=t1',
    );
  });

  it('is not there where the host can’t read a kit, and its link lands on the Dashboard', async () => {
    page({ kind: 'team', id: 't1', tab: 'brand' }, host('admin', false));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /Brand/ })).toBeNull();
    // No kinds at all: no Assets folder.
    expect(screen.queryByRole('tab', { name: 'Assets' })).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Dashboard' }).getAttribute('aria-selected')).toBe(
        'true',
      ),
    );
  });

  it('shows a member the kit, read only, with who edits it', async () => {
    const teamsHost = host('member');
    page({ kind: 'team', id: 't1', tab: 'brand' }, teamsHost);
    expect(await screen.findByText('Admins edit · everyone uses')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Brand' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Navy')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save Kit' })).toBeNull();
    expect(teamsHost.brandKit).toHaveBeenCalledWith('t1');
  });

  it('lets an admin change the kit and save it', async () => {
    const teamsHost = host('admin');
    page({ kind: 'team', id: 't1', tab: 'brand' }, teamsHost);
    fireEvent.click(
      await screen.findByRole('switch', { name: /Start New Team Documents Branded/ }),
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));
    expect(teamsHost.saveBrandKit).toHaveBeenCalledWith('t1', { ...KIT, startBranded: true });
    expect(await screen.findByText('Saved')).toBeTruthy();
  });

  it('shows a saved logo as the team’s sidebar icon at once (Work Tracker 1766)', async () => {
    const LOGO = `data:image/png;base64,${'A'.repeat(40)}`;
    const teamsHost = host('admin');
    const teamLogos = vi.fn(async () => ({ teams: {}, organisations: {} }));
    Object.assign(teamsHost, { teamLogos });
    // The tab hands the save the kit it holds; this host's save answers it with a logo, as a fresh upload would.
    teamsHost.saveBrandKit = vi.fn(async (_t: string, kit: BrandKit | null) => ({
      ok: true as const,
      value: { kit: kit && { ...kit, logos: { light: LOGO, dark: null } }, canEdit: true },
    }));
    page({ kind: 'team', id: 't1', tab: 'brand' }, teamsHost);
    const row = await screen.findByRole('treeitem', { name: 'Design' });
    await waitFor(() => expect(teamLogos).toHaveBeenCalledTimes(1));
    expect(row.querySelector('img')).toBeNull();
    fireEvent.click(
      await screen.findByRole('switch', { name: /Start New Team Documents Branded/ }),
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));
    await waitFor(() => expect(row.querySelector('img')?.getAttribute('src')).toBe(LOGO));
    expect(teamLogos).toHaveBeenCalledTimes(1);
  });
});
