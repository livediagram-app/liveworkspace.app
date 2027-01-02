import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConnectedTabs } from './connected-tab';

// What the binding hands the kit, and the op it makes; the appends and removals themselves are
// @liveworkspace/index-app's (connected-tabs.ts), tested there, and each product's over its own SQLite.

const kit = vi.hoisted(() => ({
  append: vi.fn(async (..._args: unknown[]) => ({ tabId: 't9', made: true })),
  remove: vi.fn(async (..._args: unknown[]) => 'removed'),
}));
vi.mock('@liveworkspace/index-app', () => ({
  appendConnectedTab: kit.append,
  removeConnectedTabOf: kit.remove,
}));

const connection = { id: 'cn_abcdefghijklmnop', app: 'liveplanner' as const, itemId: 'p1' };
type Env = { started: boolean };
type Listed = {
  id: string;
  name: string;
  orderIndex: number;
  folder?: string;
  connection?: typeof connection;
};
const insertTab = vi.fn(() => []);
const deleteTab = vi.fn(async () => 'deleted' as never);
const tabs = createConnectedTabs({
  db: () => 'db' as unknown as D1Database,
  linkTable: 'item_tabs',
  itemColumn: 'item_id',
  isStarted: async (env: Env) => env.started,
  insertTab,
  deleteTab,
  outline: async (env) => ({
    meta: env.started ? { name: 'Plan' } : null,
    tabs: [
      { id: 't1', name: 'One', orderIndex: 0, folder: 'F' },
      { id: 't2', name: 'Two', orderIndex: 1, connection },
    ] as Listed[],
  }),
  opKind: 'item-meta',
  filedAt: (t) => (t.folder ? { folder: t.folder } : {}),
});

const write = { connection } as unknown as Parameters<typeof tabs.add>[2];
beforeEach(() => void vi.clearAllMocks());

describe('a connected tab', () => {
  it('is added to an item that is there, stored as a new empty tab', async () => {
    expect(await tabs.add({ started: true }, 'i1', write)).toEqual({ tabId: 't9', made: true });
    const [db, id, sent, table] = kit.append.mock.calls[0] as [
      string,
      string,
      object,
      { insertTab: (id: string, name: string, at: number) => unknown },
    ];
    expect([db, id, sent]).toEqual(['db', 'i1', write]);
    expect(table).toMatchObject({ linkTable: 'item_tabs', itemColumn: 'item_id' });
    table.insertTab('t9', 'Plan', 3);
    const empty = { id: 't9', name: 'Plan', elements: [] };
    expect(insertTab).toHaveBeenCalledWith({ started: true }, 'i1', empty, 3);
  });

  it('is taken back as any tab is', async () => {
    expect(await tabs.remove({ started: true }, 'i1', connection.id)).toBe('removed');
    const table = kit.remove.mock.calls[0]![3] as { deleteTab: (id: string) => unknown };
    await table.deleteTab('t2');
    expect(deleteTab).toHaveBeenCalledWith({ started: true }, 'i1', 't2');
  });

  it('touches nothing of an item not started', async () => {
    expect(await tabs.add({ started: false }, 'i1', write)).toBe('not_found');
    expect(await tabs.remove({ started: false }, 'i1', connection.id)).toBe('not_found');
    expect(await tabs.arrival({ started: false }, 'i1')).toBeNull();
    expect(kit.append).not.toHaveBeenCalled();
    expect(kit.remove).not.toHaveBeenCalled();
  });

  it('is shown to everyone with the item open, where the product files it', async () => {
    expect(await tabs.arrival({ started: true }, 'i1')).toEqual({
      kind: 'item-meta',
      name: 'Plan',
      tabs: [
        { id: 't1', name: 'One', orderIndex: 0, folder: 'F' },
        { id: 't2', name: 'Two', orderIndex: 1, connection },
      ],
    });
  });
});
