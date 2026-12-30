// The editors' panel's cards about the open item, and that item left out of the dashboard under them
// (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: Home's dashboard").
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxAction, InboxThread, Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { comeBackToPage, leaveReturnClock } from '../data/return-to-tab-testing';
import { ExplorerPanel } from './ExplorerPanel';
import { commentsHere } from '../explorer/space-dash/ItemCards';

const NOW = Date.now();

const thread = (over: Partial<InboxThread> = {}): InboxThread => ({
  app: 'liveplanner',
  itemId: 'item-1',
  itemTitle: 'Item 1',
  itemTeamId: null,
  tabId: 't1',
  tabName: 'Board',
  elementId: 'e1',
  elementLabel: 'Card',
  card: null,
  resolved: false,
  commentCount: 1,
  latestText: 'Can you check the totals?',
  latestAuthorName: 'Priya',
  latestAuthorColor: '#f00',
  latestAuthorId: 'user_p',
  mentionsYou: false,
  mentionedBy: null,
  youCommented: false,
  onYourItem: true,
  firstAt: NOW - 100,
  latestAt: NOW - 100,
  ...over,
});

const action = (over: Partial<InboxAction> = {}): InboxAction => ({
  app: 'liveplanner',
  itemId: 'item-1',
  itemTitle: 'Item 1',
  itemTeamId: null,
  tabId: 't1',
  tabName: 'Board',
  elementId: 'e2',
  actionId: 'a1',
  elementLabel: 'Kick-off',
  name: 'Book the room',
  description: '',
  status: 'open',
  assigneeId: 'user_me',
  assigneeName: 'Me Person',
  assignerId: 'user_you',
  assignerName: 'Sam Lee',
  teamId: null,
  card: null,
  createdAt: 1,
  updatedAt: NOW - 50,
  ...over,
});

function panel(
  index: ReturnType<typeof createFakeIndex>,
  current: Item | null = index.items[0] ?? null,
) {
  render(
    <ExplorerPanel
      app="liveplanner"
      client={index.client}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      onOpenExplorer={vi.fn()}
      viewerId="user_me"
      current={current}
      open
      currentId={current?.id ?? null}
    />,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  leaveReturnClock();
});

describe('Comments Here', () => {
  it("lists the open threads and actions on the open item, newest first, and none of another item's", async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.inbox.threads = [
      thread(),
      thread({ elementId: 'e3', resolved: true, latestText: 'Done with' }),
      thread({ itemId: 'item-9', elementId: 'e4', latestText: 'Elsewhere' }),
    ];
    index.inbox.actions.push(action(), action({ actionId: 'a2', status: 'done', name: 'Old' }));
    panel(index);
    // Past the card's loading look (its own card, under the same name) once its rows are in.
    await screen.findByText('Book the room');
    const card = screen.getByRole('region', { name: 'Comments Here' });
    expect(within(card).getByText('2 open')).toBeTruthy();
    const rows = within(card).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Book the room'),
      expect.stringContaining('Can you check the totals?'),
    ]);
    expect(rows[0]!.textContent).toContain('Action for you · Board');
    expect(rows[1]!.textContent).toContain('Priya · Board');
    expect(within(card).queryByText('Elsewhere')).toBeNull();
    expect(within(card).queryByText('Done with')).toBeNull();
    // The heading's Comments, as Option A names it, leads to the Inbox.
    expect(within(card).getByRole('link', { name: /Comments/ })).toBeTruthy();
  });

  // The collab push's tabName is optional (one-explorer-contracts.md), so most products' rows carry none.
  it('leaves an empty tab name out of the line, never two dots in a row', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.inbox.threads = [thread({ tabName: '' })];
    index.inbox.actions.push(action({ tabName: '' }));
    panel(index);
    await screen.findByText('Book the room');
    const card = screen.getByRole('region', { name: 'Comments Here' });
    const rows = within(card).getAllByRole('listitem');
    expect(rows[0]!.textContent).toContain('Action for you · ');
    expect(rows[1]!.textContent).toContain('Priya · ');
    for (const row of rows) expect(row.textContent).not.toMatch(/·\s*·/);
  });

  it('says so when nothing is open on the item', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    panel(index);
    expect(await screen.findByText('No open comments here')).toBeTruthy();
  });

  it('names whom an action is for', () => {
    const rows = commentsHere(
      { threads: [], actions: [action({ assigneeId: 'user_sam', assigneeName: 'Sam' })] },
      'item-1',
    );
    expect(rows).toHaveLength(1);
    expect(commentsHere(null, 'item-1')).toEqual([]);
    expect(commentsHere({ threads: [thread()] }, null)).toEqual([]);
  });
});

describe('Here Now', () => {
  it('shows the live call with Join, and who else edited the item in the past hour', async () => {
    const item = makeItem(1);
    const index = createFakeIndex({
      items: [item],
      live: [
        {
          item,
          editedAt: NOW - 5 * 60_000,
          editor: { id: 'user_sam', name: 'Sam Lee' },
          call: null,
        },
      ],
    });
    index.itemCalls['item-1'] = {
      id: 'c1',
      spaceId: 's1',
      link: 'https://huddle.example/s1',
      people: 2,
      names: ['Ann', 'Bo'],
      startedAt: NOW - 60_000,
      endedAt: null,
      live: true,
    };
    panel(index);
    await screen.findByText('In a call');
    const card = screen.getByRole('region', { name: 'Here Now' });
    const join = within(card).getByRole('link', { name: 'Join the call' });
    expect(join.getAttribute('href')).toBe('https://huddle.example/s1');
    expect(join.className).toContain('pointer-coarse:h-11');
    expect(await screen.findByText('Sam Lee edited')).toBeTruthy();
    expect(index.calls.find((c) => c.method === 'itemCalls')?.args).toEqual(['item-1']);
    // Back on the page after the call ended: asked again.
    delete index.itemCalls['item-1'];
    act(() => comeBackToPage());
    await waitFor(() => expect(screen.queryByText('In a call')).toBeNull());
  });

  it('says nobody else is here when there is no call and only the reader edited it', async () => {
    const item = makeItem(1);
    const index = createFakeIndex({
      items: [item],
      live: [{ item, editedAt: NOW, editor: { id: 'user_me', name: 'Me' }, call: null }],
    });
    index.itemCalls['item-1'] = {
      id: 'c0',
      spaceId: 's1',
      link: '',
      people: 0,
      names: [],
      startedAt: 1,
      endedAt: 2,
      live: false,
    };
    panel(index);
    expect(await screen.findByText('Nobody else here now')).toBeTruthy();
  });

  it('asks nothing about calls with no item open, and shows neither card', async () => {
    const index = createFakeIndex({ items: [] });
    panel(index, null);
    expect(await screen.findByRole('heading', { name: 'Your Dashboard' })).toBeTruthy();
    await act(async () => {});
    expect(screen.queryByRole('region', { name: 'Here Now' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Comments Here' })).toBeNull();
    expect(index.count('itemCalls')).toBe(0);
  });
});

describe('the open item in the dashboard', () => {
  it('is left out of Continue, Recent and Live Now, which This Plan and Here Now cover', async () => {
    const items = [1, 2, 3, 4].map((i) => makeItem(i, { lastOpenedAt: NOW - i * 60_000 }));
    const index = createFakeIndex({
      items,
      live: [items[0]!, items[3]!].map((item) => ({
        item,
        editedAt: NOW - 60_000,
        editor: { id: 'user_sam', name: 'Sam Lee' },
        call: null,
      })),
      pins: ['item-1'],
    });
    panel(index);
    const section = (id: string) =>
      document.querySelector<HTMLElement>(`[data-home-section="${id}"]`);
    // Home would continue Item 1, the last opened: here it is the one already open.
    await waitFor(() => expect(section('continue')?.textContent).toContain('Item 2'));
    await waitFor(() => expect(section('recent')?.textContent).toContain('Item 3'));
    await waitFor(() => expect(section('live-now')?.textContent).toContain('Item 4'));
    for (const id of ['continue', 'recent', 'live-now'])
      expect(section(id)!.textContent).not.toContain('Item 1');
    // A pin of it stays.
    expect(document.querySelector('[data-pin-tile="item-1"]')).toBeTruthy();
  });
});
