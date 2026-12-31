// The editors' panel's cards about the open item, and that item left out of the dashboard under them
// (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: Home's dashboard").
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxAction, InboxThread, Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { comeBackToPage, leaveReturnClock } from '../data/return-to-tab-testing';
import { placeHash } from '../place';
import { openInPlace } from '../explorer/inbox/open-in-place';
import { ExplorerPanel } from './ExplorerPanel';
import { commentsHere } from '../explorer/space-dash/ItemCards';

// The page load itself is open-in-place.test.ts's: here, that every row asks for it.
vi.mock('../explorer/inbox/open-in-place', () => ({
  openInPlace: vi.fn((e: { preventDefault: () => void }) => {
    e.preventDefault();
    return true;
  }),
}));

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
      itemHref={(i, at) => `/p/${i.id}${placeHash(at)}`}
      onCreate={vi.fn()}
      onOpenExplorer={vi.fn()}
      viewerId="user_me"
      current={current}
      open
      currentId={current?.id ?? null}
    />,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(openInPlace).mockClear();
});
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

  // Work Tracker 2123: a question's row led to its plan and never said, or opened, the card it was on.
  const cardThread = (id: string, column: { name: string; done: boolean }, title: string) =>
    thread({
      tabId: '~cards',
      tabName: '',
      elementId: `th-${id}`,
      latestText: `Question on ${id}`,
      card: {
        id,
        key: 12,
        ref: 'WI-12',
        type: 'task',
        typeLabel: 'Task',
        title,
        board: { tabId: 'tab-b', elementId: 'board-1', title: 'Sprint', tabName: 'Later' },
        column,
      },
    });

  it.each([
    ['an open card', { name: 'Doing', done: false }],
    ['a card in Done', { name: 'Done', done: true }],
  ])('names %s and opens it on the thread, each time it is pressed', async (_, column) => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.inbox.threads = [cardThread('card-7', column, 'Fix login')];
    panel(index);
    const link = await screen.findByRole('link', { name: /^Question on card-7/ });
    expect(link.getAttribute('href')).toBe(
      '/p/item-1#t=tab-b&el=board-1&item=card-7&thread=th-card-7',
    );
    expect(link.getAttribute('aria-label')).toContain('WI-12 Fix login, Priya · ');
    expect(link.textContent).toContain('WI-12 Fix login');
    fireEvent.click(link);
    fireEvent.click(link);
    expect(vi.mocked(openInPlace).mock.calls.map((c) => c[1])).toEqual([
      link.getAttribute('href'),
      link.getAttribute('href'),
    ]);
  });

  it('cuts a long card name before who wrote, and never when', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const long = 'A very long card name '.repeat(8).trim();
    index.inbox.threads = [cardThread('card-7', { name: 'Doing', done: false }, long)];
    panel(index);
    const about = await screen.findByText(`WI-12 ${long}`);
    expect(about.className).toContain('truncate');
    expect(about.className).toContain('shrink-[999999]');
    expect(about.className).toContain('min-w-[13ch]');
    const line = about.closest('[data-row-line]')!;
    expect(within(line as HTMLElement).getByText('Priya').className).toContain('truncate');
    expect(line.lastElementChild!.textContent).toBe('just now');
    expect(line.lastElementChild!.className).toContain('shrink-0');
    expect(line.lastElementChild!.className).not.toContain('truncate');
  });

  // Work Tracker 2144: it was signed with the name of the person whose token the assistant used.
  it('signs an assistant’s comment with the assistant, and the reader’s own with You', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.inbox.threads = [
      thread({ latestAgent: 'Claude Code', latestText: 'Totals are off' }),
      thread({ elementId: 'e5', latestAuthorId: 'user_me', latestText: 'On it' }),
    ];
    panel(index);
    const ai = await screen.findByRole('link', { name: /^Totals are off/ });
    expect(ai.getAttribute('aria-label')).toBe('Totals are off, Claude Code · Board · just now');
    expect(ai.textContent).not.toContain('Priya');
    expect(screen.getByRole('link', { name: /^On it, You · Board/ })).toBeTruthy();
  });

  it('shows the whole line on hover once it is cut', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.inbox.threads = [cardThread('card-7', { name: 'Doing', done: false }, 'Fix login')];
    panel(index);
    const link = await screen.findByRole('link', { name: /^Question on card-7/ });
    const line = link.querySelector<HTMLElement>('[data-row-line]')!;
    Object.defineProperty(line, 'clientWidth', { value: 100 });
    Object.defineProperty(line, 'scrollWidth', { value: 200 });
    fireEvent.pointerEnter(line, { pointerType: 'mouse' });
    const tip = await screen.findByRole('tooltip', {}, { timeout: 2000 });
    expect(tip.textContent).toBe('WI-12 Fix login · Priya · just now');
  });

  it('titles a card’s action by the card, and opens the card', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const { card } = cardThread('card-7', { name: 'Doing', done: false }, 'Fix login');
    index.inbox.actions.push(
      action({ tabId: '~cards', tabName: '', elementId: 'card-7', actionId: 'card-7', card }),
    );
    panel(index);
    const region = await screen.findByRole('region', { name: 'Comments Here' });
    const link = await within(region).findByRole('link', { name: /^WI-12 Fix login/ });
    expect(link.getAttribute('href')).toBe('/p/item-1#t=tab-b&el=board-1&item=card-7');
  });

  it('opens another app’s comment and action where they are, as before', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.inbox.threads = [thread()];
    index.inbox.actions.push(action());
    panel(index);
    const region = await screen.findByRole('region', { name: 'Comments Here' });
    const comment = await within(region).findByRole('link', { name: /^Can you check/ });
    expect(comment.getAttribute('href')).toBe('/p/item-1#t=t1&el=e1&open=comments');
    const book = within(region).getByRole('link', { name: /^Book the room/ });
    expect(book.getAttribute('href')).toBe('/p/item-1#t=t1&el=e2&open=action');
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

describe('the dashboard’s rows about the open item', () => {
  it('open the card too, as Comments Here and the Inbox do', async () => {
    const card = {
      id: 'card-7',
      key: 12,
      type: 'task',
      typeLabel: 'Task',
      title: 'Fix login',
      board: { tabId: 'tab-b', elementId: 'board-1', title: 'Sprint', tabName: 'Later' },
      column: { name: 'Doing', done: false },
    };
    const index = createFakeIndex({
      items: [makeItem(1)],
      layout: { main: ['waiting', 'cards'], side: [] },
    });
    index.inbox.threads = [
      thread({ tabId: '~cards', elementId: 'th-1', card, mentionsYou: true, latestText: 'Is it?' }),
    ];
    index.inbox.actions.push(action({ elementId: 'card-7', actionId: 'card-7', card }));
    panel(index);
    const waiting = await screen.findByRole('link', {
      name: /^Is it\?, #12 Fix login, Priya mentioned you/,
    });
    expect(waiting.getAttribute('href')).toBe(
      '/p/item-1#t=tab-b&el=board-1&item=card-7&thread=th-1',
    );
    fireEvent.click(waiting);
    const mine = await screen.findByRole('link', { name: /^Fix login, #12/ });
    fireEvent.click(mine);
    expect(vi.mocked(openInPlace).mock.calls.map((c) => c[1])).toEqual([
      '/p/item-1#t=tab-b&el=board-1&item=card-7&thread=th-1',
      '/p/item-1#t=tab-b&el=board-1&item=card-7',
    ]);
  });
});

describe('Waiting on Me', () => {
  const card = {
    id: 'card-7',
    key: 12,
    ref: 'WI-12',
    type: 'task',
    typeLabel: 'Task',
    title: 'Fix login',
    board: null,
  };
  const waiting = async (threads: InboxThread[], actions: InboxAction[] = []) => {
    const index = createFakeIndex({
      items: [makeItem(1)],
      layout: { main: ['waiting'], side: [] },
    });
    index.inbox.threads = threads;
    index.inbox.actions.push(...actions);
    panel(index);
    const region = await screen.findByRole('region', { name: 'Waiting on Me' });
    await within(region).findAllByRole('listitem');
    return within(region)
      .getAllByRole('link')
      .map((l) => l.getAttribute('aria-label'))
      .filter((l) => l?.includes(' · '));
  };

  it('names the card, else the file, and who mentioned the reader or asks', async () => {
    const quinn = { id: 'user_q', name: 'Quinn' };
    const said = await waiting(
      [
        thread({ elementId: 'a', card, mentionsYou: true, latestText: 'One', latestAt: NOW - 1 }),
        thread({
          elementId: 'b',
          mentionsYou: true,
          mentionedBy: quinn,
          latestAgent: 'Claude Code',
          commentCount: 2,
          latestText: 'Two',
          latestAt: NOW - 2,
        }),
        thread({
          elementId: 'c',
          card,
          mentionsYou: true,
          mentionedBy: { ...quinn, agent: 'Claude Code' },
          latestText: 'Three',
          latestAt: NOW - 3,
        }),
        thread({
          elementId: 'd',
          card,
          asks: true,
          latestAgent: 'Claude Code',
          latestText: 'Four',
          latestAt: NOW - 4,
        }),
      ],
      [action({ updatedAt: NOW - 5 })],
    );
    expect(said).toEqual([
      'One, WI-12 Fix login, Priya mentioned you · just now',
      'Two, Item 1, Quinn mentioned you · just now',
      'Three, WI-12 Fix login, Claude Code mentioned you · just now',
      'Four, WI-12 Fix login, Claude Code asks · just now',
      'Book the room, Item 1, Action for you · just now',
    ]);
  });

  // The icon says why a row waits, so its line has the room for the card's name.
  it('draws only who in the line, the reason as its icon, and the phrase on focus', async () => {
    await waiting(
      [
        thread({ elementId: 'a', card, mentionsYou: true, latestText: 'One', latestAt: NOW - 1 }),
        thread({
          elementId: 'd',
          card,
          asks: true,
          latestAgent: 'Claude Code',
          latestText: 'Four',
          latestAt: NOW - 4,
        }),
      ],
      [action({ updatedAt: NOW - 5 })],
    );
    const region = screen.getByRole('region', { name: 'Waiting on Me' });
    const [mention, ask, act_] = within(region).getAllByRole('link');
    const line = (l: HTMLElement) => l.querySelector('[data-row-line]')!.textContent;
    expect(line(mention!)).toBe('WI-12 Fix login · Priya · just now');
    expect(line(ask!)).toBe('WI-12 Fix login · Claude Code · just now');
    expect(line(act_!)).toBe('Item 1 · just now');
    const icon = (l: HTMLElement) => l.querySelector('svg')!.innerHTML;
    expect(icon(ask!)).not.toBe(icon(mention!));
    expect(icon(act_!)).not.toBe(icon(mention!));

    act(() => mention!.focus());
    const tip = await screen.findByRole('tooltip');
    expect(tip.textContent).toBe('WI-12 Fix login · Priya mentioned you · just now');
    act(() => mention!.blur());
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
  });
});

describe('the other rows that open a place', () => {
  it('say when apart from the names, so it is never cut', async () => {
    const index = createFakeIndex({
      items: [makeItem(1)],
      layout: { main: ['waiting', 'forms', 'automations', 'calls'], side: [] },
    });
    const on = { app: 'liveplanner', itemId: 'item-1', itemTitle: 'Launch', itemTeamId: null };
    Object.assign(index.inbox, {
      forms: [
        { ...on, tabId: 't1', heading: 'Survey', boardTabId: null, unseen: 2, latestAt: NOW },
      ],
      suggestions: [
        { ...on, tabId: 't1', suggestionId: 's1', agent: 'Claude', reason: 'Typo', createdAt: NOW },
      ],
      accessRequests: [
        { ...on, id: 'r1', requesterId: 'user_b', requesterName: 'Bo', note: '', askedAt: NOW - 1 },
      ],
      notices: [{ ...on, id: 'n1', rule: 'Weekly', text: 'All done', at: NOW }],
      calls: [{ ...on, id: 'c1', byName: 'Ana', live: true, at: NOW }],
    });
    panel(index);
    for (const name of [
      'Typo, Launch, Claude suggests an edit · just now',
      'Bo asks for access, Launch, just now',
      'Survey, 2 new responses · Launch · just now',
      'All done, Weekly · Launch · just now',
      'Launch, Live now · Ana invited you · just now',
    ]) {
      const line = (await screen.findByRole('link', { name })).querySelector('[data-row-line]')!;
      expect(line.lastElementChild!.textContent).toBe('just now');
      expect(line.lastElementChild!.className).not.toContain('truncate');
    }
  });
});
