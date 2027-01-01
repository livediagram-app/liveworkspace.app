import { threadKey, type InboxResponse } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import type { Api } from './api';
import type { Auth } from './auth';
import { createInbox, inboxRows, INBOX_ROWS } from './inbox';

const thread = (over: Record<string, unknown> = {}) => ({
  app: 'livediagram',
  itemId: 'd1',
  itemTitle: 'Checkout flow',
  itemTeamId: null,
  tabId: 'tab1',
  elementId: 'el1',
  latestAuthorId: 'u2',
  latestAuthorName: 'Priya Shah',
  latestAuthorColor: '#db2777',
  latestText: 'Can we move this?',
  latestAt: 2_000,
  resolved: false,
  mentionsYou: false,
  youCommented: false,
  onYourItem: true,
  card: null,
  ...over,
});

const data = (over: Partial<InboxResponse> = {}) =>
  ({
    threads: [],
    actions: [],
    forms: [],
    calls: [],
    read: { before: 0, at: {} },
    ...over,
  }) as unknown as InboxResponse;

describe('inboxRows', () => {
  it('names who mentioned the viewer whoever replied after, and the assistant when it did', () => {
    const quinn = { id: 'u3', name: 'Quinn' };
    const mention = { mentionsYou: true, latestAgent: 'Claude' };
    const rows = inboxRows(
      data({
        threads: [
          thread({ ...mention, latestAt: 3_000, mentionedBy: quinn }),
          thread({
            ...mention,
            elementId: 'el2',
            mentionedBy: { ...quinn, agent: 'Claude Code' },
          }),
        ] as never,
      }),
      'u1',
    );
    expect(rows.map((r) => r.who)).toEqual(['Quinn', 'Claude Code']);
  });

  it('lists threads newest first, a mention said as one, with a link to the tab', () => {
    const rows = inboxRows(
      data({
        threads: [
          thread(),
          thread({ elementId: 'el2', latestAt: 3_000, mentionsYou: true }),
        ] as never,
      }),
      'u1',
    );
    expect(rows.map((r) => r.text)).toEqual(['mentioned you on', 'commented on']);
    expect(rows[0]).toMatchObject({
      kind: 'thread',
      who: 'Priya Shah',
      colour: '#db2777',
      quote: 'Can we move this?',
      canReply: true,
      unread: true,
    });
    // A row opens the app's Inbox with that message chosen, never the file.
    expect(rows[0]?.url).toBe(
      `https://www.livediagram.app/explorer/inbox?at=${encodeURIComponent(rows[0]!.key)}`,
    );
  });

  it('leaves out resolved threads and unknown apps, and reads the viewer’s own reply as read', () => {
    const rows = inboxRows(
      data({
        threads: [
          thread({ resolved: true }),
          thread({ app: 'other' }),
          thread({ elementId: 'e3', latestAuthorId: 'u1' }),
        ] as never,
      }),
      'u1',
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.unread).toBe(false);
  });

  it('reads the viewer’s assistant’s ask as unread news, named by the assistant (inbox-notices.md)', () => {
    const rows = inboxRows(
      data({
        threads: [
          thread({ latestAuthorId: 'u1', latestAgent: 'Claude', asks: true }),
          thread({ elementId: 'e2', latestAuthorId: 'u1', latestAgent: 'Claude' }),
        ] as never,
      }),
      'u1',
    );
    const ask = rows.find((r) => r.elementId === 'el1');
    expect(ask).toMatchObject({ who: 'Claude', unread: true, text: 'asked for your response on' });
    // A remark their assistant made with their token, asking nothing, is their own move.
    expect(rows.find((r) => r.elementId === 'e2')?.unread).toBe(false);
  });

  it('marks a card the viewer assigned themselves as their own move', () => {
    const action = {
      app: 'liveplanner',
      itemId: 'p1',
      itemTitle: 'Q1 Launch',
      tabId: 'b1',
      elementId: 'c1',
      actionId: 'a1',
      status: 'open',
      assigneeId: 'u1',
      assignerId: 'u1',
      assignerName: 'Me',
      name: 'Write copy',
      elementLabel: 'Card',
      description: '',
      card: null,
      updatedAt: 1_000,
    };
    const rows = inboxRows(
      data({ actions: [action, { ...action, actionId: 'a2', assignerId: 'u2' }] as never }),
      'u1',
    );
    expect(rows.map((r) => [r.key.endsWith('a1'), r.own === true])).toEqual([
      [true, true],
      [false, false],
    ]);
  });

  it('reads a row marked read as read', () => {
    const t = thread();
    const key = threadKey(t as never);
    const rows = inboxRows(
      data({ threads: [t] as never, read: { before: 0, at: { [key]: 5_000 } } }),
      'u1',
    );
    expect(rows[0]?.unread).toBe(false);
  });

  it('lists the viewer’s open actions and live calls', () => {
    const action = (over: object) => ({
      app: 'liveplanner',
      itemId: 'p1',
      itemTitle: 'Q1 Launch',
      tabId: 'b1',
      elementId: 'c1',
      actionId: 'a1',
      status: 'open',
      assigneeId: 'u1',
      assignerName: 'Sam',
      name: 'Write copy',
      elementLabel: 'Card',
      description: '',
      card: null,
      updatedAt: 1_000,
      ...over,
    });
    const rows = inboxRows(
      data({
        actions: [
          action({}),
          action({ actionId: 'a2', status: 'done' }),
          action({ actionId: 'a3', assigneeId: 'u9' }),
          action({ actionId: 'a4', card: { title: 'Hero' }, assignerName: null }),
        ] as never,
        calls: [
          {
            app: 'livehuddle',
            itemId: 'h1',
            itemTitle: 'Studio',
            byName: 'Lee',
            at: 4_000,
            live: true,
            callId: 'k1',
          },
          {
            app: 'livehuddle',
            itemId: 'h2',
            itemTitle: 'Desk',
            byName: 'Lee',
            at: 500,
            live: false,
            callId: 'k2',
          },
          {
            app: 'nope',
            itemId: 'x',
            itemTitle: 'x',
            byName: 'x',
            at: 1,
            live: true,
            callId: 'k3',
          },
        ] as never,
      }),
      'u1',
    );
    expect(rows.map((r) => [r.kind, r.text])).toEqual([
      ['call', 'is in a call on'],
      ['action', 'assigned you Write copy on'],
      ['action', 'assigned you Hero on'],
      ['call', 'called about'],
    ]);
    expect(rows[2]?.who).toBe('Someone');
    expect(rows[0]).toMatchObject({ live: true, unread: true, canReply: false });
  });

  it('keeps the newest rows only, and names an unnamed author', () => {
    const many = Array.from({ length: INBOX_ROWS + 5 }, (_, i) =>
      thread({ elementId: `e${i}`, latestAt: i, latestAuthorName: '', latestAgent: null }),
    );
    const rows = inboxRows(data({ threads: many as never }), null);
    expect(rows).toHaveLength(INBOX_ROWS);
    expect(rows[0]?.who).toBe('Someone');
    expect(rows[0]?.at).toBe(INBOX_ROWS + 4);
  });
});

function setup() {
  const index = {
    inbox: vi.fn(async () => data({ threads: [thread()] as never })),
    markInbox: vi.fn(async () => undefined),
  };
  const api = { index } as unknown as Api;
  const auth = {
    session: vi.fn(async () => ({ signedIn: true, sub: 'u1', email: null, teams: [] })),
    require: vi.fn(async () => 'tok'),
  } as unknown as Auth;
  return { index, inbox: createInbox(api, auth) };
}

describe('createInbox', () => {
  it('reads the count and rows, keeps the last, and tells listeners', async () => {
    const { inbox } = setup();
    const seen = vi.fn();
    inbox.onChange(seen);
    const view = await inbox.read();
    expect(view.count).toBe(1);
    expect(view.rows).toHaveLength(1);
    expect(inbox.last()).toBe(view);
    expect(seen).toHaveBeenCalledWith(view);
  });

  it('marks all read, or one row', async () => {
    const { inbox, index } = setup();
    await inbox.markAllRead();
    expect(index.markInbox).toHaveBeenCalledWith({ all: true });
    const view = await inbox.markRead({ key: 'k', at: 1 });
    expect(index.markInbox).toHaveBeenCalledWith({ read: [{ key: 'k', at: 1 }] });
    // Read again after one row, so the toolbar badge's count follows it.
    expect(view).toBe(inbox.last());
    expect(view.count).toBe(1);
  });

  it('replies through the thread’s own app with the workspace token', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }));
    const { inbox } = setup();
    await inbox.reply({
      row: { app: 'livediagram', itemId: 'd1', tabId: 'tab1', elementId: 'el1' },
      text: '  On it  ',
    });
    expect(fetch).toHaveBeenCalled();
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/www\.livediagram\.app\/api\//);
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer tok');
    expect(init.credentials).toBe('omit');
    expect(init.body).toEqual(expect.stringContaining('On it'));
    fetch.mockClear();
    await inbox.reply({
      row: { app: 'livediagram', itemId: 'd1', tabId: 'tab1', elementId: 'el1' },
      text: '   ',
    });
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockRestore();
  });
});
