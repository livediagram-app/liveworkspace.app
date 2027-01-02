import { describe, expect, it, vi } from 'vitest';
import { IndexError, type IndexClient, type Item } from '@liveworkspace/index-client';
import { createIndexAdapters, folderOf } from './index-adapters';

const client = { listItems: vi.fn(async () => ({ items: [], nextCursor: null })) };

const adapters = createIndexAdapters({
  app: 'livediagram',
  indexFor: (ctx: { index: boolean }) => (ctx.index ? (client as unknown as IndexClient) : null),
  json: (body, init) => Response.json(body, init),
  itemKey: 'boardId',
  intentOf: () => ({ opensIn: 'draw' }),
  modeOf: (s) => ({ mode: s.mode ?? 'board' }),
  unknown: { tabKind: null },
  linkFields: { purpose: 'share' },
});

const item = (over: Partial<Item> = {}) =>
  ({
    id: 'a',
    ownerId: 'o',
    title: 'A',
    sharedVia: 'CODE',
    folderId: 'f',
    teamId: 't',
    source: null,
    createdAt: 1,
    updatedAt: 2,
    summary: null,
    ...over,
  }) as unknown as Item;

const link = {
  code: 'CODE',
  itemId: 'a',
  level: 'edit',
  tabId: null,
  expiry: 'never' as const,
  expiresAt: null,
  createdAt: 1,
};

describe('the index as an api answers it', () => {
  it('hands the caller’s client, or answers 503 on a deployment without an index', async () => {
    expect(adapters.clientFor({ index: true })).toBe(client);
    const none = adapters.clientFor({ index: false }) as Response;
    expect(none.status).toBe(503);
    expect(await none.json()).toEqual({ error: 'index_unavailable' });
  });

  it('answers a refusal with the index’s status and code', async () => {
    const res = adapters.refusal(new IndexError(403, 'forbidden'));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'forbidden' });
  });

  it('reads an item with nothing summarised as one with no stats, in the clients’ field order', () => {
    const summary = adapters.summaryOf(item());
    expect(summary).toEqual({
      id: 'a',
      ownerId: 'o',
      name: 'A',
      shareable: false,
      shareCode: 'CODE',
      folderId: 'f',
      teamId: 't',
      source: null,
      savedAt: 2,
      createdAt: 1,
      opensIn: 'draw',
      empty: false,
      stats: null,
      tabKind: null,
    });
    expect(Object.keys(summary).slice(-4)).toEqual(['opensIn', 'empty', 'stats', 'tabKind']);
  });

  it('reads the stats it has, an unreadable one as none', () => {
    const stats = (summary: Record<string, unknown>) => adapters.summaryOf(item({ summary }));
    expect(stats({ elements: 3, comments: 2, bytes: 9, empty: true, mode: 'draw' })).toMatchObject({
      empty: true,
      stats: { mode: 'draw', elements: 3, comments: 2, bytes: 9 },
    });
    expect(stats({ elements: 3, comments: 'x' }).stats).toEqual({
      mode: 'board',
      elements: 3,
      comments: 0,
      bytes: 0,
    });
    expect(adapters.summaryOf(item({ source: 'ai' })).source).toBe('mcp');
  });

  it('says a link’s level, and a level it does not know as a Viewer’s', () => {
    expect(adapters.shareLinkOf(link)).toEqual({
      code: 'CODE',
      boardId: 'a',
      role: 'edit',
      createdAt: 1,
      expiry: 'never',
      expiresAt: null,
      tabId: null,
      purpose: 'share',
    });
    expect(adapters.shareLinkOf({ ...link, level: 'admin' }).role).toBe('view');
  });

  it('asks the index for this app’s items alone', async () => {
    await adapters.listItems(client as unknown as IndexClient, 'personal');
    await adapters.listAsked(client as unknown as IndexClient, { team: 'all' });
    expect(client.listItems).toHaveBeenCalledTimes(2);
    for (const [asked] of client.listItems.mock.calls as unknown as [{ app: string }][])
      expect(asked.app).toBe('livediagram');
  });

  it('asks the index for what is shared with the caller in this app alone', async () => {
    const listShared = vi.fn(async () => ({ shared: [], nextCursor: null }));
    const shared = { listShared } as unknown as IndexClient;
    expect(await adapters.sharedAsked(shared, { team: undefined, shared: true, limit: 5 })).toEqual(
      [],
    );
    expect(listShared).toHaveBeenCalledWith({ app: 'livediagram', limit: 5 });
  });

  it('reads a folder with the clients’ fields alone', () => {
    const f = {
      id: 'f',
      ownerId: 'o',
      parentId: null,
      teamId: null,
      name: 'F',
      createdAt: 1,
      updatedAt: 2,
    };
    expect(folderOf({ ...f, extra: 1 } as never)).toEqual(f);
  });
});
