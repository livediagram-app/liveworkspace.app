// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, ItemTypeCatalogue, ItemWrite } from '@liveplanner/items';
import { makeAxisIds, type SheetJson } from '@liveplanner/sheets';
import type { ThreadAction } from '../api/card-threads';
import type { OfflineBackend, OfflineProjectRecord } from './offline-store';
import { testRecord } from './offline-test-utils';

// docs/specs/006-project/offline-mode.md "The last edits as the page goes": a card field or a cell left by the closing
// page writes then, and hears no more from IndexedDB. The next page reads the same database and localStorage.
const ME = { id: 'me', name: 'Me', color: '#2563eb' };
const item = (id: string, title: string): Item => ({
  id,
  type: 'task',
  key: id === 'item-one' ? 1 : 2,
  rank: id === 'item-one' ? 'i' : 'j',
  fields: { title, status: 'todo' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: ME,
  updatedBy: ME,
});
const [row, col] = [makeAxisIds(1)[0]!, makeAxisIds(1)[0]!];
const sheet: SheetJson = {
  id: 'sheet-1',
  tabId: 't1',
  title: 'Sheet',
  layout: { rows: [row], cols: [col] },
  cells: [],
  rev: 0,
  createdAt: 0,
  updatedAt: 0,
  updatedBy: ME,
};
const retitle = (title: string, id = 'item-one'): ItemWrite => ({
  kind: 'patch',
  id,
  patch: { set: { title } },
});

const heard: [string, EventListener][] = [];
const listen = window.addEventListener.bind(window);
vi.spyOn(window, 'addEventListener').mockImplementation((type: string, run: unknown) => {
  heard.push([type, run as EventListener]);
  listen(type, run as EventListener);
});

let disk: Map<string, OfflineProjectRecord>;

/** A page of its own on the shared disk; `stop` ends every answer from IndexedDB. */
async function page() {
  vi.resetModules();
  // The page before this one hears nothing more.
  for (const [type, run] of heard.splice(0)) window.removeEventListener(type, run);
  let gone: 'stopped' | 'deaf' | null = null;
  const answer = async <T>(run: () => T): Promise<T> => {
    if (gone === 'stopped') return new Promise<never>(() => {});
    const out = structuredClone(run());
    return gone ? new Promise<never>(() => {}) : out;
  };
  const backend: OfflineBackend = {
    get: (id) => answer(() => disk.get(id)),
    put: (rec) => answer(() => void disk.set(rec.id, structuredClone(rec))),
    delete: (id) => answer(() => void disk.delete(id)),
    all: () => answer(() => [...disk.values()]),
    has: (id) => answer(() => disk.has(id)),
    update: (id, change) =>
      answer(() => {
        const next = change(structuredClone(disk.get(id)));
        if (next === 'delete') disk.delete(id);
        else if (next) disk.set(id, structuredClone(next));
      }),
  };
  (await import('./offline-store')).__setOfflineBackend(backend);
  const items = await import('./offline-items');
  const sheets = await import('./offline-sheets');
  const writes = await import('./offline-writes');
  const threads = await import('./offline-threads');
  await items.offlineFetchItems('d1');
  return {
    write: (write: ItemWrite) => items.offlineWriteItem('d1', write, ME),
    cell: (text: string, id = 'sheet-1') =>
      sheets.offlineWriteSheet(
        'd1',
        id,
        {
          write: { kind: 'cells', cells: [{ r: row, c: col, i: { n: Number(text) } }] },
        } as never,
        ME,
      ),
    comment: (action: ThreadAction) =>
      threads.offlineWriteThread('d1', action, { ownerId: 'me', by: ME }),
    newSheet: (id: string) =>
      sheets.offlineCreateSheet(
        'd1',
        { id, tabId: 't1', title: id, layout: { rows: [row], cols: [col] } },
        ME,
      ),
    noSheet: (id: string) => sheets.offlineDeleteSheet('d1', id),
    types: (itemTypes: ItemTypeCatalogue) => writes.offlineWriteItemTypes('d1', itemTypes),
    stop: () => (gone = 'stopped'),
    // Its writes land, and it never hears so.
    deaf: () => (gone = 'deaf'),
    leave: () => window.dispatchEvent(new Event('pagehide')),
  };
}
const kept = () => Object.keys(localStorage).filter((k) => k.includes(':unsaved:'));
const titles = () => disk.get('d1')!.items!.map((i) => i.fields['title']);

// Every page loads the item and sheet engines anew.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(() => {
  localStorage.clear();
  window.dispatchEvent(new Event('pageshow'));
  disk = new Map([
    [
      'd1',
      testRecord({
        items: [item('item-one', 'One'), item('item-two', 'Two')],
        itemsRev: 1,
        itemsNextKey: 3,
        sheets: [sheet],
      }),
    ],
  ]);
});

describe('card and sheet writes as the page goes', () => {
  it.each(['made as it goes', 'on their way as it goes'])(
    '%s are there at the next open',
    async (when) => {
      const p = await page();
      p.stop();
      if (when === 'made as it goes') p.leave();
      void p.write(retitle('Typed'));
      void p.write(retitle('Typed on'));
      void p.write(retitle('Other', 'item-two'));
      void p.cell('7');
      p.leave();
      expect(kept()).toHaveLength(1);
      await page();
      expect(titles()).toEqual(['Typed on', 'Other']);
      expect(disk.get('d1')!.sheets![0]!.cells).toHaveLength(1);
      expect(kept()).toEqual([]);
    },
  );

  it('are dropped once they land, and change nothing if one landed unheard', async () => {
    const p = await page();
    p.leave();
    await p.write(retitle('Typed'));
    expect(kept()).toEqual([]);

    p.deaf();
    void p.write(retitle('Next'));
    await vi.waitFor(() => expect(titles()[0]).toBe('Next'));
    expect(kept()).toHaveLength(1);
    const landed = structuredClone(disk.get('d1'));
    await page();
    expect(disk.get('d1')).toEqual(landed);
    expect(kept()).toEqual([]);
  });

  it('hold the card types too, unless another window changed them since', async () => {
    const [mine, theirs] = [
      { types: [] },
      { types: [], mark: 1 },
    ] as unknown as ItemTypeCatalogue[];
    for (const since of [null, theirs!]) {
      const p = await page();
      p.stop();
      p.leave();
      void p.types(mine!);
      if (since) disk.set('d1', { ...disk.get('d1')!, itemTypes: since });
      await page();
      expect(disk.get('d1')!.itemTypes).toEqual(since ?? mine);
      disk.set('d1', { ...disk.get('d1')!, itemTypes: null });
    }
  });

  describe('and a press just before it', () => {
    const start: ThreadAction = { kind: 'start', itemId: 'item-one', text: 'First' };
    const said = () => disk.get('d1')!.threads?.map((t) => t.comments.map((c) => c.text));

    it('a comment, and a reply to it, are there at the next open', async () => {
      const p = await page();
      const made = (await p.comment(start)) as { thread: { id: string } };
      p.stop();
      void p.comment({ kind: 'reply', threadId: made.thread.id, text: 'Second' });
      void p.comment({ ...start, text: 'Another' });
      p.leave();
      expect(said()).toEqual([['First']]);
      await page();
      expect(said()).toEqual([['First', 'Second'], ['Another']]);
      expect(kept()).toEqual([]);
    });

    it('a comment that landed unheard is not said twice', async () => {
      const p = await page();
      p.deaf();
      void p.comment(start);
      p.leave();
      await vi.waitFor(() => expect(said()).toEqual([['First']]));
      const landed = structuredClone(disk.get('d1'));
      expect(kept()).toHaveLength(1);
      await page();
      expect(disk.get('d1')).toEqual(landed);
    });

    it('a new sheet comes back with what was typed on it, and a deleted one stays gone', async () => {
      const p = await page();
      p.stop();
      void p.newSheet('sheet-2');
      void p.cell('7', 'sheet-2');
      void p.noSheet('sheet-1');
      p.leave();
      await page();
      expect(disk.get('d1')!.sheets!.map((s) => [s.id, s.cells.length])).toEqual([['sheet-2', 1]]);
      expect(kept()).toEqual([]);
    });

    it('a sheet and a thread another window wrote to since are left as they are', async () => {
      const p = await page();
      const { thread } = (await p.comment(start)) as { thread: { id: string } };
      p.stop();
      void p.noSheet('sheet-1');
      void p.comment({ kind: 'deleteThread', threadId: thread.id });
      p.leave();
      const rec = disk.get('d1')!;
      const theirs = {
        ...rec,
        sheets: rec.sheets!.map((s) => ({ ...s, rev: 4 })),
        threads: rec.threads!.map((t) => ({ ...t, resolved: true })),
      };
      disk.set('d1', theirs);
      await page();
      expect(disk.get('d1')).toEqual(theirs);
      expect(kept()).toEqual([]);
    });
  });

  it('leave a card another window changed since, and still save the rest', async () => {
    const p = await page();
    p.leave();
    p.stop();
    void p.write({
      kind: 'patches',
      patches: [
        { id: 'item-one', patch: { set: { title: 'Mine' } } },
        { id: 'item-two', patch: { set: { title: 'Mine too' } } },
      ],
    });
    const rec = disk.get('d1')!;
    disk.set('d1', {
      ...rec,
      items: [{ ...rec.items![0]!, ...item('item-one', 'Theirs'), rev: 5 }, rec.items![1]!],
    });
    await page();
    expect(titles()).toEqual(['Theirs', 'Mine too']);
  });

  it('keep nothing while the page stays', async () => {
    const p = await page();
    await p.write(retitle('Typed'));
    expect(kept()).toEqual([]);
    expect(titles()[0]).toBe('Typed');
  });
});
