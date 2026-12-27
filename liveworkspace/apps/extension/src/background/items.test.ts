import { describe, expect, it, vi } from 'vitest';
import type { Api } from './api';
import { createItems, EVENT_WORDS, itemView, SEARCH_LIMIT, summaryLine } from './items';

const item = (id: string, over: Record<string, unknown> = {}) =>
  ({
    id,
    app: 'livediagram',
    title: `Item ${id}`,
    teamId: 't1',
    updatedAt: 10,
    summary: null,
    ...over,
  }) as never;

function setup() {
  const index = {
    listItems: vi.fn(async () => ({
      items: [item('a'), item('b', { app: 'nope' })],
      dash: {
        pins: [item('p')],
        live: [
          { item: item('a'), editedAt: 1, editor: { id: 'u2', name: 'Sam' }, call: null },
          {
            item: item('h', { app: 'livehuddle', title: 'Studio' }),
            editedAt: 1,
            editor: null,
            call: { people: 2, names: ['Lee', 'Ana'], link: 'https://x/call' },
          },
          {
            item: item('q', { app: 'livehuddle' }),
            editedAt: 1,
            editor: null,
            call: { people: 0, names: [], link: 'l' },
          },
        ],
        calls: {},
        layout: null,
      },
      nextCursor: null,
    })),
    listPins: vi.fn(async () => ({ pins: [item('p')] })),
    pinItem: vi.fn(async () => undefined),
    unpinItem: vi.fn(async () => undefined),
    listShared: vi.fn(async () => ({ shared: [{ item: item('s') }], nextCursor: null })),
    getItem: vi.fn(async () => ({ item: item('g', { title: '' }) })),
    itemHistory: vi.fn(async () => ({
      events: [{ type: 'edited', actorName: 'Sam', occurredAt: 99 }],
    })),
  };
  const raw = vi.fn(async () => new Response('<svg/>', { status: 200 }));
  const api = { index, raw, workspace: () => 'https://www.liveworkspace.app' } as unknown as Api;
  return { index, raw, items: createItems(api) };
}

describe('summaryLine and itemView', () => {
  it('says when the person opened it, apart from its last change', () => {
    expect(itemView(item('a', { lastOpenedAt: 7 }))).toMatchObject({ openedAt: 7, updatedAt: 10 });
    expect(itemView(item('a'))?.openedAt).toBeNull();
  });

  it('says what an item holds', () => {
    expect(summaryLine({ summary: { elements: 1, comments: 3 } })).toBe('1 element · 3 comments');
    expect(summaryLine({ summary: { elements: 2, comments: 1 } })).toBe('2 elements · 1 comment');
    expect(summaryLine({ summary: null } as never)).toBeNull();
  });

  it('leaves out an app the extension doesn’t know and names an untitled item', () => {
    expect(itemView(item('x', { app: 'nope' }))).toBeNull();
    expect(itemView(item('x', { title: '', teamId: undefined }))).toMatchObject({
      title: 'Untitled',
      teamId: null,
      editor: null,
      call: null,
    });
  });
});

describe('createItems', () => {
  it('reads Home: recent, pins, live calls with people in, and who is editing', async () => {
    const { items, index } = setup();
    const home = await items.home({ team: 't1' });
    expect(index.listItems).toHaveBeenCalledWith(
      expect.objectContaining({ view: 'recent', dash: true, team: 't1' }),
    );
    expect(home.recent.map((i) => i.id)).toEqual(['a']);
    expect(home.recent[0]?.editor).toBe('Sam');
    expect(home.pins.map((i) => i.id)).toEqual(['p']);
    expect(home.live).toEqual([
      {
        itemId: 'h',
        app: 'livehuddle',
        title: 'Studio',
        people: 2,
        names: ['Lee', 'Ana'],
        link: 'https://x/call',
      },
    ]);
    expect(home.editing).toBe(1);
  });

  it('searches only with words, within a team and app', async () => {
    const { items, index } = setup();
    expect(await items.search({ q: '  ' })).toEqual([]);
    expect(index.listItems).not.toHaveBeenCalled();
    await items.search({ q: ' flow ', app: 'livediagram' });
    expect(index.listItems).toHaveBeenCalledWith({
      view: 'all',
      q: 'flow',
      limit: SEARCH_LIMIT,
      team: undefined,
      app: 'livediagram',
    });
  });

  it('reads pins, shared, one item, and pins and unpins', async () => {
    const { items, index } = setup();
    expect((await items.pins()).map((i) => i.id)).toEqual(['p']);
    expect((await items.shared()).map((i) => i.id)).toEqual(['s']);
    expect((await items.item({ id: 'g' }))?.title).toBe('Untitled');
    await items.pin({ id: 'a', on: true });
    await items.pin({ id: 'a', on: false });
    expect(index.pinItem).toHaveBeenCalledWith('a');
    expect(index.unpinItem).toHaveBeenCalledWith('a');
  });

  it('reads a preview once per version and appearance, as a data URL, null when there is none', async () => {
    const { items, raw } = setup();
    const url = await items.preview({ id: 'a', v: 1, appearance: 'dark' });
    expect(url).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg/>')}`);
    await items.preview({ id: 'a', v: 1, appearance: 'dark' });
    expect(raw).toHaveBeenCalledTimes(1);
    expect(raw).toHaveBeenCalledWith(
      'https://www.liveworkspace.app/api/previews/items/a?v=1&appearance=dark',
    );
    raw.mockResolvedValueOnce(new Response('', { status: 404 }));
    expect(await items.preview({ id: 'b', v: 1, appearance: 'light' })).toBeNull();
  });

  it('asks again for a preview a busy server did not draw, and never for one there is none of', async () => {
    const { items, raw } = setup();
    raw.mockClear();
    raw.mockResolvedValueOnce(new Response('', { status: 503 }));
    expect(await items.preview({ id: 'q', v: 1, appearance: 'light' })).toBeNull();
    expect(await items.preview({ id: 'q', v: 1, appearance: 'light' })).toContain('data:image/svg');
    raw.mockResolvedValueOnce(new Response('', { status: 404 }));
    expect(await items.preview({ id: 'r', v: 1, appearance: 'light' })).toBeNull();
    expect(await items.preview({ id: 'r', v: 1, appearance: 'light' })).toBeNull();
    expect(raw).toHaveBeenCalledTimes(3);
  });

  it('forgets a failed preview so the next look tries again, and keeps a bounded number', async () => {
    const { items, raw } = setup();
    raw.mockRejectedValueOnce(new TypeError('offline'));
    await expect(items.preview({ id: 'z', v: 1, appearance: 'light' })).rejects.toThrow('offline');
    await items.preview({ id: 'z', v: 1, appearance: 'light' });
    expect(raw).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 100; i++) await items.preview({ id: `n${i}`, v: 1, appearance: 'light' });
    await items.preview({ id: 'n0', v: 1, appearance: 'light' });
    expect(raw).toHaveBeenCalledTimes(103);
  });

  it('says the latest change in words, and nothing when there is no history', async () => {
    const { items, index } = setup();
    expect(await items.latest({ id: 'a' })).toEqual({
      who: 'Sam',
      what: EVENT_WORDS.edited,
      at: 99,
    });
    index.itemHistory.mockResolvedValueOnce({
      events: [{ type: 'opened_by_visitor', actorName: null, occurredAt: 1 }],
    } as never);
    expect(await items.latest({ id: 'a' })).toEqual({ who: null, what: 'changed it', at: 1 });
    index.itemHistory.mockRejectedValueOnce(new Error('x'));
    expect(await items.latest({ id: 'a' })).toBeNull();
  });

  it('tells an item’s History in words: comments, old names, actions, and You for the person', async () => {
    const { index, raw } = setup();
    const api = { index, raw, workspace: () => 'https://www.liveworkspace.app' } as unknown as Api;
    const items = createItems(api, async () => 'u1');
    index.itemHistory.mockResolvedValueOnce({
      events: [
        {
          id: 'e1',
          type: 'commented',
          actorId: 'u2',
          actorName: 'Sam',
          detail: { text: 'Looks good' },
          occurredAt: 9,
        },
        {
          id: 'e2',
          type: 'renamed',
          actorId: 'u1',
          actorName: 'Ada',
          detail: { from: 'Draft' },
          occurredAt: 8,
        },
        {
          id: 'e3',
          type: 'edited',
          actorId: 'u3',
          actorName: null,
          detail: { agent: 'Claude' },
          occurredAt: 7,
        },
        {
          id: 'e4',
          type: 'action_done',
          actorId: null,
          actorName: null,
          detail: { action: 'Ship it' },
          occurredAt: 6,
        },
      ],
    } as never);
    expect(await items.history({ id: 'a', limit: 500 })).toEqual([
      { id: 'e1', who: 'Sam', self: false, what: 'commented', text: 'Looks good', at: 9 },
      { id: 'e2', who: 'You', self: true, what: 'renamed it', text: 'was “Draft”', at: 8 },
      { id: 'e3', who: 'Claude', self: false, what: 'edited it', text: null, at: 7 },
      { id: 'e4', who: 'Someone', self: false, what: 'finished an action', text: 'Ship it', at: 6 },
    ]);
    expect(index.itemHistory).toHaveBeenLastCalledWith('a', { limit: 30 });
  });

  it('hands out a live share link at the level asked, making one when there is none, and moves to the Trash', async () => {
    const { items, index } = setup();
    const more = {
      listShareLinks: vi.fn(async () => ({
        links: [
          { code: 'old', level: 'view', tabId: null, expiresAt: 1, public: false },
          { code: 'tab', level: 'view', tabId: 't1', expiresAt: null, public: false },
          {
            code: 'pass',
            level: 'view',
            tabId: null,
            expiresAt: null,
            connection: { hostItemId: 'h', hostApp: 'liveplanner', hostTitle: 'Plan' },
          },
          { code: 'live', level: 'view', tabId: null, expiresAt: null, public: false },
        ],
      })),
      createShareLink: vi.fn(async () => ({ link: { code: 'new1' } })),
      getItem: vi.fn(async () => ({ item: { app: 'liveplanner' } })),
      deleteItem: vi.fn(async () => undefined),
      restoreItem: vi.fn(async () => undefined),
    };
    Object.assign(index, more);
    expect(await items.shareLink({ id: 'a', level: 'view' })).toBe(
      'https://www.liveplanner.app/project/shared?s=live',
    );
    expect(more.createShareLink).not.toHaveBeenCalled();
    expect(await items.shareLink({ id: 'a', level: 'edit' })).toBe(
      'https://www.liveplanner.app/project/shared?s=new1',
    );
    expect(more.createShareLink).toHaveBeenCalledWith('a', { level: 'edit' });
    await items.trash({ id: 'a' });
    expect(more.deleteItem).toHaveBeenCalledWith('a');
    await items.restore({ id: 'a' });
    expect(more.restoreItem).toHaveBeenCalledWith('a');
  });

  it('says You for the signed-in person’s own change, and an agent’s name for its write', async () => {
    const { index, raw } = setup();
    const api = { index, raw, workspace: () => 'https://www.liveworkspace.app' } as unknown as Api;
    const items = createItems(api, async () => 'u1');
    index.itemHistory.mockResolvedValueOnce({
      events: [{ type: 'edited', actorId: 'u1', actorName: 'Ada', occurredAt: 5 }],
    } as never);
    expect((await items.latest({ id: 'a' }))?.who).toBe('You');
    index.itemHistory.mockResolvedValueOnce({
      events: [{ type: 'edited', actorId: 'u2', actorName: 'Sam', occurredAt: 5 }],
    } as never);
    expect((await items.latest({ id: 'a' }))?.who).toBe('Sam');
    index.itemHistory.mockResolvedValueOnce({
      events: [
        {
          type: 'edited',
          actorId: 'u1',
          actorName: 'Ada',
          detail: { agent: 'Claude' },
          occurredAt: 5,
        },
      ],
    } as never);
    expect((await items.latest({ id: 'a' }))?.who).toBe('Claude');
  });
});
