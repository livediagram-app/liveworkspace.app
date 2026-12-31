// @vitest-environment jsdom
// Each space's Archive (liveworkspace/docs/specs/004-index/one-explorer.md "Archived"): its tab, shown only while it
// holds something, in My Work, a team and Offline; what it lists; Bring Back, from its row and from the dialog; and
// More's Archived, every space's at once, each file's space named.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explorerPath, viewFromLocation, type ExplorerView } from '../../views';
import { createFakeIndex, makeItem, type FakeIndex } from '../../test/fakeClient';
import { teamChanges } from '../../data/teamChanges';
import { Explorer } from '../Explorer';

const TEAM = { id: 't1', name: 'Design' };
const put = (n: number, extra: Parameters<typeof makeItem>[1] = {}) =>
  makeItem(n, { archivedAt: 5_000, ...extra });

function page(
  view: ExplorerView,
  index: FakeIndex,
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
    ...extra,
  };
  render(<Explorer {...props} view={view} />);
  return { onNavigate };
}
const tabEl = () => document.querySelector<HTMLElement>('[data-space-tab="archive"]');

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('liveworkspace:explorer-view-mode', 'list');
});
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('the Archive tab', () => {
  it('shows from the Dashboard’s one answer, before the Trash, and asks nothing of its own', async () => {
    const index = createFakeIndex({ items: [put(1), makeItem(2)] });
    page({ kind: 'all' }, index);
    expect(await screen.findByRole('tab', { name: 'Archive' })).toBeTruthy();
    expect(index.count('spaceDash')).toBe(1);
    expect(index.calls.some((c) => JSON.stringify(c.args).includes('archived'))).toBe(false);
    const order = [...document.querySelectorAll('[data-space-tab]')].map((t) =>
      t.getAttribute('data-space-tab'),
    );
    expect(order.indexOf('archive')).toBe(order.indexOf('trash') - 1);
  });

  it('stays hidden while the space’s own Archive is empty, or the index is too old to say', async () => {
    // A team's archived file is not My Work's.
    const index = createFakeIndex({ items: [put(1, { teamId: 't1' }), makeItem(2)] });
    page({ kind: 'dashboard' }, index);
    await screen.findByRole('region', { name: 'Recently Changed' });
    expect(tabEl()?.hidden).toBe(true);
    cleanup();
    const old = createFakeIndex({ items: [put(1), makeItem(2)] });
    const ask = old.client.spaceDash;
    old.client.spaceDash = async (...args) => {
      const { archived: _gone, ...dash } = await ask(...args);
      return dash;
    };
    page({ kind: 'dashboard' }, old);
    await screen.findByRole('region', { name: 'Recently Changed' });
    expect(tabEl()?.hidden).toBe(true);
  });

  it('comes at once when a file of the space is archived, and goes if the index refuses', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { teamId: 't1', ownerId: 'user_other' })],
    });
    let refuse = () => {};
    index.client.archiveItem = () =>
      new Promise((_done, no) => {
        refuse = () => no(new Error('down'));
      });
    page({ kind: 'team', id: 't1', tab: 'files' }, index);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Menu for Item 1' }))[0]!);
    expect(tabEl()?.hidden).toBe(true);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
    expect(await screen.findByRole('tab', { name: 'Archive' })).toBeTruthy();
    refuse();
    await waitFor(() => expect(tabEl()?.hidden).toBe(true));
  });

  it('has the Trash’s Help button, on the article’s own part, and so has Archived', async () => {
    const helpHref = (view: ExplorerView) =>
      view.kind === 'archived' ? '/help/explorer/explorer-page/#archived' : undefined;
    for (const view of [{ kind: 'archived', team: null }, { kind: 'archived' }] as const) {
      page(view, createFakeIndex({ items: [put(1)] }), { helpHref });
      const help = await screen.findByRole('link', { name: /Help/ });
      expect(help.getAttribute('href')).toBe('/help/explorer/explorer-page/#archived');
      cleanup();
    }
  });

  it('lands a link to an empty Archive on Files', async () => {
    const { onNavigate } = page(
      { kind: 'archived', team: 't1' },
      createFakeIndex({ items: [makeItem(2, { teamId: 't1' })] }),
    );
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 't1', tab: 'files' },
        '/explorer/team?id=t1&tab=files',
        { replace: true },
      ),
    );
  });

  it('shows on Offline while this browser archived something there', async () => {
    const thisBrowser = {
      items: [
        {
          id: 'l1',
          title: 'Local 1',
          createdAt: 1,
          updatedAt: 2,
          lastOpenedAt: null,
          trashedAt: null,
          archivedAt: 3,
        },
      ],
      itemHref: (i: { id: string }) => `/p/${i.id}`,
    };
    page({ kind: 'archived', offline: true }, createFakeIndex(), { thisBrowser });
    expect(await screen.findByRole('tab', { name: 'Archive' })).toBeTruthy();
    expect(await screen.findByText('Local 1')).toBeTruthy();
  });
});

describe('a space’s Archive', () => {
  const items = () => [
    put(1, { teamId: 't1', ownerId: 'user_other' }),
    put(2, { teamId: 't1' }),
    put(3),
    makeItem(4, { teamId: 't1' }),
  ];

  it('lists that space’s alone, and Bring Back puts one at the top of its Files', async () => {
    const index = createFakeIndex({ items: items() });
    page({ kind: 'archived', team: 't1' }, index);
    const card = await screen.findByRole('region', { name: 'Design' });
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText(/Anyone in Design can find them/)).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Bring Back Item 1' }));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { folderId: null },
      ]),
    );
    expect(await screen.findByText('Moved “⁨Item 1⁩” to ⁨Design⁩.')).toBeTruthy();
    await waitFor(() => expect(document.querySelector('[data-archive-row="item-1"]')).toBeNull());
  });

  it('goes with its last file, landing on Files', async () => {
    const { onNavigate } = page(
      { kind: 'archived', team: null },
      createFakeIndex({ items: items() }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Bring Back Item 3' }));
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
  });

  it('opens nothing: a name says it is archived, and brings it back', async () => {
    const index = createFakeIndex({ items: items() });
    page({ kind: 'archived', team: 't1' }, index);
    fireEvent.click(await screen.findByRole('link', { name: 'Item 2' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('“⁨Item 2⁩” is archived')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Bring Back' }));
    await waitFor(() => expect(index.count('updateItem')).toBe(1));
  });

  it('says which only the person can see, and renames one in place', async () => {
    const index = createFakeIndex({ items: [put(1, { archivedAlone: true }), put(2)] });
    page({ kind: 'archived', team: null }, index);
    expect(await screen.findAllByText('Only you can see it')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Item 2' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const input = await screen.findByRole('textbox', { name: 'Rename Item 2' });
    fireEvent.change(input, { target: { value: 'New name' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByRole('link', { name: 'New name' })).toBeTruthy();
  });

  it('says on a card which only the person can see', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
    const index = createFakeIndex({ items: [put(1, { archivedAlone: true }), put(2)] });
    page({ kind: 'archived', team: null }, index);
    expect(await screen.findAllByText('Only you can see it')).toHaveLength(1);
    expect(document.querySelector('[data-archive-cards]')).toBeTruthy();
  });

  // Work Tracker 2080: where a Trash card has Restore.
  it('has Bring Back on the card, for someone who may, in the space’s Archive and in Archived', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
    for (const view of [{ kind: 'archived', team: 't1' }, { kind: 'archived' }] as const) {
      const index = createFakeIndex({
        items: [put(1, { teamId: 't1' }), put(2, { teamId: 't1', access: 'view' })],
      });
      page(view, index);
      const button = await screen.findByRole('button', { name: 'Bring Back Item 1' });
      expect(button.closest('[data-item-card="item-1"]')).toBeTruthy();
      expect(document.querySelector('[data-item-card="item-2"]')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Bring Back Item 2' })).toBeNull();
      // Everything here is archived: the card doesn't say it again.
      expect(document.querySelector('[data-file-mark="archived"]')).toBeNull();
      fireEvent.click(button);
      await waitFor(() =>
        expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
          'item-1',
          { folderId: null },
        ]),
      );
      cleanup();
    }
  });

  it('leaves Bring Back off a row, too, for someone who may not', async () => {
    const index = createFakeIndex({
      items: [put(1, { teamId: 't1' }), put(2, { teamId: 't1', access: 'view' })],
    });
    page({ kind: 'archived', team: 't1' }, index);
    expect(await screen.findByRole('button', { name: 'Bring Back Item 1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Bring Back Item 2' })).toBeNull();
  });

  it('draws cards in Card, with Bring Back in their menu', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
    page({ kind: 'archived', team: 't1' }, createFakeIndex({ items: items() }));
    await waitFor(() => expect(document.querySelector('[data-archive-cards]')).toBeTruthy());
    fireEvent.click(await screen.findByRole('button', { name: 'Menu for Item 2' }));
    expect(await screen.findByRole('menuitem', { name: 'Bring Back' })).toBeTruthy();
  });
});

it('keeps every old address, and names each file’s space where every space’s are listed', async () => {
  for (const view of [
    { kind: 'archived' },
    { kind: 'archived', team: null },
    { kind: 'archived', team: 't1' },
    { kind: 'archived', offline: true },
  ] as const) {
    const [path, search] = explorerPath(view).split('?');
    expect(viewFromLocation(path!, search)).toEqual(view);
  }
  expect(viewFromLocation('/explorer/archived', 'move=x')).toEqual({ kind: 'archived' });
  localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
  const { onNavigate } = page(
    { kind: 'archived' },
    createFakeIndex({ items: [put(1, { teamId: 't1' }), put(2)] }),
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Design · Archive' }));
  expect(onNavigate).toHaveBeenCalledWith(
    { kind: 'archived', team: 't1' },
    '/explorer/archived?team=t1',
  );
  const own = screen.getByRole('button', { name: 'My Work · Archive' });
  // The space's name is the part a narrow card cuts; "Archive" never is.
  const [, name, tail] = [...own.children];
  expect([name!.textContent, tail!.textContent]).toEqual(['My Work', ' · Archive']);
  expect(name!.classList.contains('truncate')).toBe(true);
  expect(tail!.classList.contains('shrink-0')).toBe(true);
});
