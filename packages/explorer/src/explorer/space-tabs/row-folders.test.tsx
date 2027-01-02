// @vitest-environment jsdom
// The row's folders, Vault (Archive, Trash) and Admin (People, Usage, Audit Log) beside Assets (liveworkspace/docs/specs/
// 004-index/one-explorer.md "The row's folders: Assets, Vault and Admin", Work Tracker 2249): what each holds for whom,
// one unfolded at a time, every old address landing on its tab, the keyboard, and the drag that opens Vault.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { teamChanges } from '../../data/teamChanges';
import type { GalleryHost } from '../../library/types';
import { createFakeIndex, makeItem, type FakeIndex } from '../../test/fakeClient';
import { viewFromLocation, type ExplorerView } from '../../views';
import { Explorer } from '../Explorer';

const TEAM = { id: 't1', name: 'Design' };
const binned = (n: number, teamId: string | null = null) =>
  makeItem(n, { teamId, trashedAt: Date.now() - 1000 });
const archived = (n: number, teamId: string | null = null) =>
  makeItem(n, { teamId, archivedAt: 5_000 });

const teamsHost = (role: 'admin' | 'member'): TeamsHost =>
  ({
    myTeams: vi.fn(async () => ({ teams: [{ ...TEAM, memberCount: 1 }], invitations: [] })),
    team: vi.fn(async (): Promise<TeamDetails> => ({
      team: { ...TEAM, organisation: null, myRole: role, myMemberId: 'm1' },
      members: [
        {
          id: 'm1',
          userId: 'user_me',
          email: 'me@x.test',
          name: 'Sam Doe',
          role,
          status: 'joined',
        },
      ],
      inviteLink: null,
    })),
  }) as unknown as TeamsHost;

const gallery = (): GalleryHost => ({
  list: vi.fn(async () => []),
  usage: vi.fn(async () => ({ uses: {}, unchecked: new Set<string>() })),
  imageBlob: vi.fn(async () => new Blob()),
  remove: vi.fn(async () => {}),
});

function page(
  view: ExplorerView,
  index: FakeIndex = createFakeIndex(),
  extra: Partial<React.ComponentProps<typeof Explorer>> = {},
) {
  const onNavigate = vi.fn();
  const props = {
    app: 'liveplanner' as const,
    client: index.client,
    onNavigate,
    itemHref: (i: { id: string }) => `/p/${i.id}`,
    onCreate: vi.fn(),
    viewerId: 'user_me',
    heroHidden: true,
    teams: [TEAM],
    spaces: () => ({ gallery: gallery() }),
    ...extra,
  };
  const out = render(<Explorer {...props} view={view} />);
  return {
    onNavigate,
    redraw: (next: ExplorerView) => out.rerender(<Explorer {...props} view={next} />),
  };
}

const folder = (id: string) => document.querySelector<HTMLElement>(`[data-row-folder="${id}"]`);
const chip = (name: string) => screen.getByRole('tab', { name });
const open = () =>
  [...document.querySelectorAll<HTMLElement>('[data-row-folder][data-expanded]')].map(
    (f) => f.dataset.rowFolder,
  );
/** The row as it is seen: every tab and chip that shows and can be reached, in order. */
const row = () =>
  [...document.querySelectorAll<HTMLElement>('[data-space-tabs] [role="tab"]')]
    .filter((t) => !t.closest('[hidden]') && !t.closest('[inert]'))
    .map((t) => t.dataset.spaceTab ?? t.dataset.assetKind);
const key = (el: HTMLElement, k: string) => fireEvent.keyDown(el, { key: k });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('liveworkspace:explorer-view-mode', 'list');
});
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('what each folder holds', () => {
  it('gives a team’s admin Vault with both, and Admin with People and the Audit Log, after the rule', async () => {
    const index = createFakeIndex({ items: [archived(1, 't1'), binned(2, 't1')] });
    page({ kind: 'team', id: 't1', tab: 'files' }, index, { teamsHost: teamsHost('admin') });
    await screen.findByRole('tab', { name: 'Archive' });
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'vault', 'admin']);
    expect(document.querySelector('[data-space-tabs-rule]')!.nextElementSibling).toBe(
      folder('admin'),
    );
    expect(chip('Vault').getAttribute('aria-description')).toBe(
      'A folder of 2 tabs: shows them beside it.',
    );
    fireEvent.click(chip('Vault'));
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'vault', 'archive', 'trash', 'admin']);
    // One at a time: Admin folds Vault.
    fireEvent.click(chip('Admin'));
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'vault', 'admin', 'people', 'audit']);
    expect(screen.getByRole('tab', { name: /People/ }).textContent).toMatch(/People\s*1/);
    fireEvent.click(chip('Assets'));
    expect(open()).toEqual(['assets']);
  });

  it('gives a member Admin with People alone, and never says there is more', async () => {
    page({ kind: 'team', id: 't1', tab: 'files' }, createFakeIndex(), {
      teamsHost: teamsHost('member'),
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Admin' }));
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'admin', 'people']);
    expect(chip('Admin').getAttribute('aria-description')).toBe(
      'A folder of 1 tab, open: its tabs are beside it.',
    );
    expect(document.querySelector('[data-space-tab="audit"]')).toBeNull();
  });

  it('has no Admin on a My Work nobody runs, nor on Offline, and no rule standing alone', async () => {
    for (const view of [{ kind: 'all' }, { kind: 'offline' }] as const) {
      page(view, createFakeIndex(), { thisBrowser: { items: [], itemHref: () => '/x' } });
      await screen.findByRole('tab', { name: /Files/ });
      expect(folder('admin')).toBeNull();
      expect(document.querySelector('[data-space-tabs-rule]')).toBeNull();
      cleanup();
    }
  });

  it('holds only the one that shows, and is not there with neither', async () => {
    page({ kind: 'all' }, createFakeIndex({ items: [archived(1)] }));
    fireEvent.click(await screen.findByRole('tab', { name: 'Vault' }));
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'vault', 'archive']);
    cleanup();
    page({ kind: 'all' }, createFakeIndex({ items: [binned(1)] }));
    fireEvent.click(await screen.findByRole('tab', { name: 'Vault' }));
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'vault', 'trash']);
    cleanup();
    const index = createFakeIndex({ items: [makeItem(1)] });
    page({ kind: 'all' }, index);
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    expect(folder('vault')!.hidden).toBe(true);
  });

  it('stays out of the row until the counts are known, then stands there folded', async () => {
    const index = createFakeIndex({ items: [binned(1), makeItem(2)] });
    index.hold.add('spaceDash');
    page({ kind: 'all' }, index);
    await screen.findByRole('tab', { name: /Files/ });
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    expect(folder('vault')!.hidden).toBe(true);
    act(() => index.release());
    await waitFor(() => expect(folder('vault')!.hidden).toBe(false));
    expect(open()).toEqual([]);
    // The counts came in the read the page already makes.
    expect(index.count('spaceDash')).toBe(1);
  });
});

describe('a page inside a folder', () => {
  it.each([
    ['/explorer/archived?team=t1', 'vault', 'Archive'],
    ['/explorer/trash?team=t1', 'vault', 'Trash'],
    ['/explorer/team?id=t1&tab=people', 'admin', 'People'],
    ['/explorer/team?id=t1&tab=audit', 'admin', 'Audit Log'],
    ['/explorer/images?team=t1', 'assets', 'Images'],
  ])('opens %s with its folder unfolded and its tab selected', async (address, id, name) => {
    const [path, search] = address.split('?');
    const index = createFakeIndex({ items: [archived(1, 't1'), binned(2, 't1')] });
    page(viewFromLocation(path!, search), index, { teamsHost: teamsHost('admin') });
    const tab = await screen.findByRole('tab', { name: new RegExp(`^${name}`), selected: true });
    expect(tab.closest('[inert]')).toBeNull();
    expect(tab.closest('[data-row-folder]')).toBe(folder(id));
    expect(open()).toEqual([id]);
    expect(screen.getAllByRole('tab', { selected: true })).toHaveLength(1);
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(tab.id);
  });

  it('folds from its chip with the page staying, the chip then the selected tab', async () => {
    const { onNavigate, redraw } = page(
      { kind: 'trash' },
      createFakeIndex({ items: [binned(1), makeItem(2)] }),
    );
    await screen.findByRole('tab', { name: 'Trash', selected: true });
    fireEvent.click(chip('Vault'));
    expect(onNavigate).not.toHaveBeenCalled();
    expect(open()).toEqual([]);
    expect(chip('Vault').getAttribute('aria-selected')).toBe('true');
    expect(chip('Vault').tabIndex).toBe(0);
    // Another folder's chip unfolds it over the page; the page's own says it holds it.
    fireEvent.click(chip('Assets'));
    expect(open()).toEqual(['assets']);
    expect(chip('Vault').getAttribute('aria-selected')).toBe('true');
    // Going to a tab outside hands the row back to the page: none unfolded.
    redraw({ kind: 'dashboard' });
    await screen.findByRole('tab', { name: 'Dashboard', selected: true });
    expect(open()).toEqual([]);
  });
});

describe('the keyboard', () => {
  it('walks every chip and the open folder’s tabs, unfolding as it arrives', async () => {
    const index = createFakeIndex({ items: [archived(1, 't1'), binned(2, 't1')] });
    const { onNavigate } = page({ kind: 'team', id: 't1', tab: 'files' }, index, {
      teamsHost: teamsHost('admin'),
    });
    await screen.findByRole('tab', { name: 'Archive' });
    key(chip('Dashboard'), 'ArrowRight');
    expect(document.activeElement).toBe(chip('Assets'));
    expect(open()).toEqual(['assets']);
    key(screen.getByRole('tab', { name: 'Images' }), 'ArrowRight');
    expect(document.activeElement).toBe(chip('Vault'));
    expect(open()).toEqual(['vault']);
    expect(onNavigate).not.toHaveBeenCalled();
    key(chip('Vault'), 'ArrowRight');
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'archived', team: 't1' },
      '/explorer/archived?team=t1',
    );
    key(chip('Trash'), 'ArrowRight');
    expect(document.activeElement).toBe(chip('Admin'));
    // End goes to the last in reach, Home to the first.
    key(chip('Admin'), 'End');
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'audit' },
      '/explorer/team?id=t1&tab=audit',
    );
    key(chip('Audit Log'), 'Home');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Files/ }));
  });
});

describe('a drag of something of the space', () => {
  const transfer = () => {
    const data = new Map<string, string>();
    return {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: (type: string, value: string) => void data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
      get types() {
        return [...data.keys()];
      },
    };
  };
  const rowOf = async (id: string) => {
    await waitFor(() => expect(document.querySelector(`[data-item-row="${id}"]`)).toBeTruthy());
    return document.querySelector(`[data-item-row="${id}"]`)!;
  };

  it('unfolds Vault over whichever folder was open, and puts the row back when it ends', async () => {
    page({ kind: 'all' }, createFakeIndex({ items: [makeItem(1), archived(2), binned(3)] }));
    const source = await rowOf('item-1');
    await screen.findByRole('tab', { name: 'Archive' });
    fireEvent.click(chip('Assets'));
    const dt = transfer();
    fireEvent.dragStart(source, { dataTransfer: dt });
    expect(open()).toEqual(['vault']);
    expect(chip('Trash').closest('[inert]')).toBeNull();
    expect(chip('Trash').dataset.trashBin).toBe('waiting');
    fireEvent.dragEnd(source, { dataTransfer: dt });
    expect(open()).toEqual(['assets']);
  });

  it('shows a hidden Vault for the drop and takes it on the Trash, folding once it has landed', async () => {
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)] });
    page({ kind: 'all' }, index);
    const source = await rowOf('item-1');
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    expect(folder('vault')!.hidden).toBe(true);
    const dt = transfer();
    fireEvent.dragStart(source, { dataTransfer: dt });
    expect(folder('vault')!.hidden).toBe(false);
    expect(row()).toEqual(['files', 'dashboard', 'assets', 'vault', 'trash']);
    const trash = chip('Trash');
    fireEvent.dragEnter(trash, { dataTransfer: dt });
    fireEvent.dragOver(trash, { dataTransfer: dt });
    fireEvent.drop(trash, { dataTransfer: dt });
    fireEvent.dragEnd(source, { dataTransfer: dt });
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
    // It holds the item now, so Vault stays, folded as it was before the drag.
    await waitFor(() => expect(open()).toEqual([]));
    expect(folder('vault')!.hidden).toBe(false);
  });

  it('hides Vault again when the drag ends without a drop', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    page({ kind: 'all' }, index);
    const source = await rowOf('item-1');
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    const dt = transfer();
    fireEvent.dragStart(source, { dataTransfer: dt });
    fireEvent.dragEnd(source, { dataTransfer: dt });
    expect(folder('vault')!.hidden).toBe(true);
  });
});
