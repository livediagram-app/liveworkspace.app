// @vitest-environment jsdom
// The Files tab's count (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs", Work Tracker 1991: "quite
// often the "Files" tab badge just goes missing leaving a weird gap"): it shows wherever it can be known (a folder
// opened from a link, Files with a filter set, Offline), keeps the badge's room only while a read that will count it
// is out, and keeps no room at all when there is none to show (past the index's cap, a failed read).
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type Folder } from '@liveworkspace/index-client';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { teamChanges } from '../../data/teamChanges';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { writeThisBrowserStore, type ThisBrowserItem } from '../../this-browser';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';
import { useThisBrowserList } from '../ThisBrowser';

const TEAM = { id: 't1', name: 'Design' };
const details: TeamDetails = {
  team: { id: 't1', name: 'Design', organisation: null, myRole: 'member', myMemberId: 'm1' },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role: 'member',
      status: 'joined',
    },
  ],
  inviteLink: null,
};

const teamsHost = (): TeamsHost =>
  ({
    myTeams: vi.fn(async () => ({ teams: [{ ...TEAM, memberCount: 1 }], invitations: [] })),
    team: vi.fn(async () => details),
  }) as unknown as TeamsHost;

const folder = (
  id: string,
  teamId: string | null = null,
  parentId: string | null = null,
): Folder => ({
  id,
  name: `Folder ${id}`,
  parentId,
  teamId,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

// My Work's root: two items and the Shopping folder (three); one more item inside Shopping. The team's root: one item.
const seed = () =>
  createFakeIndex({
    items: [
      makeItem(1),
      makeItem(2),
      makeItem(3, { folderId: 'shop' }),
      makeItem(4, { teamId: 't1' }),
    ],
    folders: [folder('shop'), folder('sub', null, 'shop')],
  });

function page(view: ExplorerView, index = seed(), extra: { teamsHost?: TeamsHost } = {}) {
  const props = {
    app: 'livedocuments' as const,
    client: index.client,
    onNavigate: vi.fn(),
    itemHref: (i: { id: string }) => `/p/${i.id}`,
    onCreate: vi.fn(),
    viewerId: 'user_me',
    heroHidden: true,
    teams: [TEAM],
    ...extra,
  };
  const out = render(<Explorer {...props} view={view} />);
  return {
    ...out,
    redraw: (next: ExplorerView) => out.rerender(<Explorer {...props} view={next} />),
  };
}

const filesTab = () => screen.findByRole('tab', { name: /Files/ });
const room = (tab: HTMLElement) => tab.querySelector('[data-count-room]');
// The tab's own label and, where there is one, its badge: no room and no badge leaves the label alone.
const badges = (tab: HTMLElement) => tab.querySelectorAll('span.rounded-full').length;
// Whether a read after the first `from` calls asked for My Work's root (a folder's list names its folder).
const readRootSince = (index: ReturnType<typeof seed>, from: number) =>
  index.calls.slice(from).some((c) => {
    const query = c.args[0] as { view?: string; folder?: string } | undefined;
    return query?.view === 'all' && !query.folder;
  });

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('the Files tab’s count', () => {
  it('shows in My Work’s folder opened straight from a link, counting the root', async () => {
    page({ kind: 'folder', id: 'shop' });
    const files = await filesTab();
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*3/));
    expect(room(files)).toBeNull();
  });

  it('shows in a team’s folder opened straight from a link', async () => {
    const index = seed();
    index.folders.push(folder('tf', 't1'));
    page({ kind: 'team', id: 't1', folderId: 'tf' }, index, { teamsHost: teamsHost() });
    const files = await filesTab();
    // The team's one item at its root and the folder beside it.
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*2/));
  });

  it('keeps the badge’s room while the count is read, then shows it in place', async () => {
    const index = seed();
    index.hold.add('listItems');
    page({ kind: 'folder', id: 'shop' }, index);
    const files = await filesTab();
    await waitFor(() => expect(room(files)).not.toBeNull());
    expect(room(files)?.className).toContain('invisible');
    act(() => index.release());
    index.hold.clear();
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*3/));
    expect(room(files)).toBeNull();
  });

  it('keeps the badge’s room, with no badge yet, while the folder tree is loading', async () => {
    const index = seed();
    index.hold.add('listFolders');
    page({ kind: 'folder', id: 'shop' }, index);
    const files = await filesTab();
    // The root's items are read, but the root's folders are not known yet: the count waits for both.
    await waitFor(() => expect(index.count('listItems')).toBeGreaterThan(0));
    await act(async () => {});
    expect(room(files)?.className).toContain('invisible');
    // Only the unseen room: no badge that shows.
    expect(files.querySelectorAll('span.rounded-full:not(.invisible)')).toHaveLength(0);
    act(() => index.release());
    index.hold.clear();
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*3/));
    expect(room(files)).toBeNull();
  });

  it('reads the root once, however many folders and tabs the page then moves through', async () => {
    const index = seed();
    const { redraw } = page({ kind: 'folder', id: 'shop' }, index);
    const files = await filesTab();
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*3/));
    const reads = index.calls.length;
    redraw({ kind: 'folder', id: 'sub' });
    redraw({ kind: 'trash' });
    const again = await filesTab();
    await waitFor(() => expect(again.textContent).toMatch(/Files\s*3/));
    // The folder's own list and the Trash's: never the root's count again.
    expect(readRootSince(index, reads)).toBe(false);
  });

  it('shows on Files with a filter set, counting the whole root', async () => {
    page({ kind: 'all', q: 'Item 1' });
    const files = await filesTab();
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*3/));
  });

  it('leaves no gap when the read fails', async () => {
    const index = seed();
    index.fail.set('listItems', new IndexError(500, 'unknown'));
    page({ kind: 'folder', id: 'shop' }, index);
    const files = await filesTab();
    await waitFor(() => expect(room(files)).toBeNull());
    expect(badges(files)).toBe(0);
    expect(files.textContent).toBe('Files');
  });

  it('leaves no gap past the index’s count cap, on Files and on every tab after', async () => {
    const index = seed();
    const list = index.client.listItems.bind(index.client);
    index.client.listItems = async (query, options) => {
      const out = await list(query, options);
      return out.counts ? { ...out, counts: { ...out.counts, more: true } } : out;
    };
    const { redraw } = page({ kind: 'all' }, index);
    await screen.findByText('Item 2');
    const files = await filesTab();
    await waitFor(() => expect(room(files)).toBeNull());
    expect(badges(files)).toBe(0);
    const reads = index.calls.length;
    redraw({ kind: 'trash' });
    const again = await filesTab();
    expect(room(again)).toBeNull();
    expect(badges(again)).toBe(0);
    // Known to have none: no tab reads the root to count it again.
    expect(readRootSince(index, reads)).toBe(false);
  });

  it('leaves no gap in a folder when the root runs past the index’s count cap', async () => {
    const index = seed();
    const list = index.client.listItems.bind(index.client);
    // The root's first page with more after it and a count past the cap: nothing to count it by.
    index.client.listItems = async (query, options) => {
      const out = await list(query, options);
      return query?.counts
        ? { ...out, nextCursor: 'more', counts: { ...out.counts!, more: true } }
        : out;
    };
    const { redraw } = page({ kind: 'folder', id: 'shop' }, index);
    const files = await filesTab();
    await waitFor(() =>
      expect(index.calls.some((c) => (c.args[0] as { counts?: boolean })?.counts)).toBe(true),
    );
    await waitFor(() => expect(room(files)).toBeNull());
    expect(badges(files)).toBe(0);
    const reads = index.calls.length;
    redraw({ kind: 'trash' });
    expect(room(await filesTab())).toBeNull();
    expect(readRootSince(index, reads)).toBe(false);
  });
});

describe('Offline’s Files count', () => {
  const APP = 'liveplanner' as const;
  const local = (n: number, extra: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
    id: `local-${n}`,
    title: `Local ${n}`,
    createdAt: 1_000 + n,
    updatedAt: 2_000 + n,
    lastOpenedAt: null,
    trashedAt: null,
    ...extra,
  });

  function Live({ view, host }: { view: ExplorerView; host: boolean }) {
    const items = useThisBrowserList(host ? APP : null);
    return (
      <Explorer
        app={APP}
        client={createFakeIndex().client}
        view={view}
        onNavigate={vi.fn()}
        itemHref={(item) => `/project/${item.id}`}
        onCreate={() => {}}
        viewerId="user_me"
        heroHidden
        thisBrowser={host ? { items, itemHref: (item) => `/project/${item.id}` } : undefined}
      />
    );
  }

  it('counts its root’s live items and folders, there and in a folder', async () => {
    writeThisBrowserStore(APP, {
      items: [
        local(1),
        local(2, { folderId: 'a' }),
        local(3, { trashedAt: 5 }),
        local(4, { archivedAt: 6 }),
      ],
      folders: [{ id: 'a', name: 'Trips', parentId: null, createdAt: 1, updatedAt: 1 }],
    });
    const { rerender } = render(<Live view={{ kind: 'offline' }} host />);
    const files = await filesTab();
    expect(files.textContent).toMatch(/Files\s*2/);
    rerender(<Live view={{ kind: 'offline', folder: 'a' }} host />);
    expect((await filesTab()).textContent).toMatch(/Files\s*2/);
  });

  it('keeps no room where there is no Offline list', async () => {
    render(<Live view={{ kind: 'offline' }} host={false} />);
    const files = await filesTab();
    expect(room(files)).toBeNull();
    expect(files.textContent).toBe('Files');
  });
});
