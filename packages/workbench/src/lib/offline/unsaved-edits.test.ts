// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyMeta,
  createOfflineStore,
  removeTab,
  upsertTabWith,
  type OfflineChange,
  type OfflineStoreConfig,
} from './offline-store-core';
import { contentHash, UNSAVED_EDIT_MAX_CHARS, type UnsavedChange } from './unsaved-edits';

// Each test's own stores alone hear of its page going.
const leaving = vi.hoisted(() => ({ now: false, keeps: new Set<() => void>() }));
vi.mock('./leaving', () => ({
  onLeaving: (keep: () => void) => leaving.keeps.add(keep),
  isLeaving: () => leaving.now,
}));

// Each product's docs/specs/006-*/offline-mode.md "The last edits as the page goes". A page that goes hears no more
// from IndexedDB, so its writes never land; the next page reads the same database and localStorage.
type El = { id: string; x: number; src?: string };
type Tab = { id: string; name: string; folder?: string; elements: El[]; pages?: unknown };
type Rec = {
  id: string;
  name: string;
  tabs: Tab[];
  savedAt: number;
  trashedAt?: number;
  presentation?: string | null;
  settings?: Record<string, unknown>;
};
type Config = OfflineStoreConfig<Rec, Tab, Rec, string>;
type Files = NonNullable<Config['files']>;

let disk: Map<string, Rec>;
let clock = 1000;

function page(files?: Files, restoreExtra?: Config['restoreExtra']) {
  let gone = false;
  const ids = new Set(disk.keys());
  // Writes stopped before they land, as a closing page's are, and let through again by `land`.
  let held: (() => void)[] | null = null;
  const answer = async <T>(run: () => T): Promise<T> => {
    if (gone) return new Promise<never>(() => {});
    if (held) await new Promise<void>((go) => held!.push(go));
    if (gone) return new Promise<never>(() => {});
    return structuredClone(run());
  };
  const s = createOfflineStore<Tab, Rec, Rec, string>({
    backend: () => ({
      get: (id) => answer(() => disk.get(id)),
      put: (rec) => answer(() => void disk.set(rec.id, structuredClone(rec))),
      delete: (id) => answer(() => void disk.delete(id)),
      all: () => answer(() => [...disk.values()]),
      update: (id, change: OfflineChange<Rec>) =>
        answer(() => {
          const next = change(structuredClone(disk.get(id)));
          if (next === 'delete') disk.delete(id);
          else if (next) disk.set(id, structuredClone(next));
        }),
    }),
    rememberId: (id) => void ids.add(id),
    forgetId: (id) => void ids.delete(id),
    isOfflineIdSync: (id) => ids.has(id),
    noteThisBrowser: () => {},
    toItem: (rec) => rec,
    toSummary: (rec) => rec.id,
    migrateTab: (tab) => tab,
    trashedError: (id) => new Error(`trashed ${id}`),
    missingError: (id) => new Error(`missing ${id}`),
    unsaved: {
      store: 'app-offline',
      upsertTab: upsertTabWith,
      removeTab,
      applyMeta,
      parts: {
        read: (rec, name) => rec.settings?.[name],
        write: (rec, name, value, at) => ({
          ...rec,
          settings: { ...rec.settings, [name]: value },
          savedAt: at,
        }),
      },
    },
    ...(files ? { files } : {}),
    ...(restoreExtra ? { restoreExtra } : {}),
  });
  return {
    s,
    hold: () => (held = []),
    /** What is held lands, and all after it; with `only`, that many and nothing after. */
    land: async (only?: number) => {
      const go = held ?? [];
      held = only === undefined ? null : go.slice(only);
      go.slice(0, only).forEach((f) => f());
      await settle();
    },
    /** Hears no more from the database. */
    stop: () => (gone = true),
    flush: (change: UnsavedChange<Tab>) => s.flush('o1', change, ++clock),
    /** The unload flush, and the page is gone. */
    close: (change: UnsavedChange<Tab>) => {
      s.flush('o1', change, ++clock);
      gone = true;
    },
  };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

const tab = (id: string, x: number, over: Partial<Tab> = {}): Tab => ({
  id,
  name: id.toUpperCase(),
  elements: [
    { id: 'a', x },
    { id: 'b', x: 7 },
  ],
  ...over,
});
const kept = () => Object.keys(localStorage).filter((k) => k.startsWith('app-offline:unsaved:'));
const xOf = (id: string) => disk.get('o1')!.tabs.find((t) => t.id === id)?.elements[0]!.x;

/** An editor open on both tabs of the item. */
async function open(files?: Files) {
  const p = page(files);
  await p.s.loadItem('o1');
  await p.s.loadTab('o1', 't1');
  await p.s.loadTab('o1', 't2');
  return p;
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  disk = new Map([
    ['o1', { id: 'o1', name: 'One', tabs: [tab('t1', 1), tab('t2', 1)], savedAt: 1 }],
  ]);
});

describe('the last edits as the page goes', () => {
  it('are there at the next open, though no write landed', async () => {
    (await open()).close({ tabs: [tab('t1', 2)] });
    await settle();
    expect(xOf('t1')).toBe(1);
    const next = page();
    expect((await next.s.loadTab('o1', 't1'))!.elements[0]!.x).toBe(2);
    expect([xOf('t1'), xOf('t2')]).toEqual([2, 1]);
    expect(kept()).toEqual([]);
  });

  it.each<[string, (s: ReturnType<typeof page>['s']) => Promise<unknown>]>([
    ['the item', (s) => s.loadItem('o1')],
    ['the list', (s) => s.listItems()],
    ['the whole record, for Sync', (s) => s.offlineGetRecord('o1')],
    ['Sync’s last look', (s) => s.offlineDeleteIfUnchanged('o1', (rec) => rec.savedAt === 1)],
  ])('are put back by a read of %s', async (_, read) => {
    (await open()).close({ tabs: [tab('t1', 2)] });
    await read(page().s);
    expect(xOf('t1')).toBe(2);
  });

  // offline-mode.md "Edits made while it moves": the last moment of a Sync, where a page closing beside it can't yet know
  // the record has gone to the server.
  it.each([
    [
      'sends the record again where a page closed on an edit as it went',
      { tabs: [tab('t1', 2)] },
      2,
    ],
    ['lets the record go where that page left nothing new', { deletedIds: ['never-there'] }, null],
  ])('%s', async (_when, change, x) => {
    const [syncing, closing] = [await open(), await open()];
    const remove = disk.delete.bind(disk);
    vi.spyOn(disk, 'delete').mockImplementationOnce((id) => {
      const gone = remove(id);
      closing.close(change);
      return gone;
    });
    const found = await syncing.s.offlineDeleteIfUnchanged('o1', (rec) => rec.savedAt === 1);
    expect(found.outcome).toBe(x === null ? 'deleted' : 'changed');
    expect(disk.has('o1') ? xOf('t1') : null).toBe(x);
    expect(kept()).toEqual([]);
  });

  it('go once their own write has landed, and are not wanted if it lands unheard', async () => {
    const p = await open();
    p.flush({ tabs: [tab('t1', 2)] });
    expect(kept()).toHaveLength(1);
    await settle();
    expect(kept()).toEqual([]);

    p.close({ tabs: [tab('t1', 3)] });
    disk.set('o1', upsertTabWith(disk.get('o1')!, tab('t1', 3), 50));
    await page().s.loadItem('o1');
    expect(disk.get('o1')!.savedAt).toBe(50);
    expect(kept()).toEqual([]);
  });

  it('never replace a tab another window saved since, and still bring back the others', async () => {
    const p = await open();
    const other = await open();
    p.close({ tabs: [tab('t1', 2), tab('t2', 2)] });
    // The other window's own save, over the copy it had.
    disk.set('o1', upsertTabWith(disk.get('o1')!, tab('t1', 9), 5000));
    await other.s.loadItem('o1');
    expect([xOf('t1'), xOf('t2')]).toEqual([9, 2]);
    expect(disk.get('o1')!.savedAt).toBe(5000);
    expect(kept()).toEqual([]);
  });

  // offline-mode.md "Two tabs of one browser": what each changed stays, in one tab too.
  it('go into a tab another window saved since, where that one left them alone', async () => {
    const at = (els: Record<string, number>, more: object = {}): Tab => ({
      ...tab('t1', 0),
      elements: Object.entries(els).map(([id, x]) => ({ id, x })),
      ...more,
    });
    disk.get('o1')!.tabs[0] = at({ a: 1, b: 1, c: 1, d: 1 }, { pages: 'one' });
    const p = await open();
    p.close({ tabs: [at({ a: 2, b: 2, d: 1, mine: 1 }, { name: 'Mine' })] });
    const theirs = at({ a: 1, b: 9, c: 1, theirs: 1 }, { pages: 'one', folder: 'F' });
    disk.set('o1', upsertTabWith(disk.get('o1')!, theirs, 5000));
    await page().s.loadItem('o1');
    // b was changed there too and stays; c was removed here and d there.
    expect(disk.get('o1')!.tabs[0]).toEqual(
      at({ a: 2, b: 9, theirs: 1, mine: 1 }, { name: 'Mine', folder: 'F' }),
    );
    expect(kept()).toEqual([]);
  });

  it('of the version before, which say nothing of what they were made over, are left out then', async () => {
    const p = await open();
    p.close({ tabs: [tab('t1', 2)] });
    const key = kept()[0]!;
    const entry = JSON.parse(localStorage.getItem(key)!) as { tabs: { was?: unknown }[] };
    delete entry.tabs[0]!.was;
    localStorage.setItem(key, JSON.stringify(entry));
    disk.set('o1', upsertTabWith(disk.get('o1')!, tab('t1', 1, { folder: 'F' }), 5000));
    await page().s.loadItem('o1');
    expect(xOf('t1')).toBe(1);
  });

  it('never come back over an edit made and undone after them', async () => {
    const p = await open();
    p.hold();
    p.flush({ tabs: [tab('t1', 2)] });
    await p.land();
    await p.s.saveTab('o1', tab('t1', 1), ++clock);
    await page().s.loadItem('o1');
    expect(xOf('t1')).toBe(1);
  });

  it.each([
    ['lands', true],
    ['never lands', false],
  ])('hold though an autosave was on its way and %s', async (_, lands) => {
    const p = await open();
    p.hold();
    void p.s.saveTab('o1', tab('t1', 2), ++clock);
    await settle();
    p.flush({ tabs: [tab('t1', 3)] });
    if (lands) disk.set('o1', upsertTabWith(disk.get('o1')!, tab('t1', 2), clock));
    await page().s.loadItem('o1');
    expect(xOf('t1')).toBe(3);
  });

  it('are not dropped by an older autosave landing as the page goes', async () => {
    const p = await open();
    p.hold();
    void p.s.saveTab('o1', tab('t1', 2), ++clock);
    await settle();
    p.flush({ tabs: [tab('t1', 3)] });
    // The autosave lands; the flush's own write, behind it, never does.
    await p.land(1);
    expect(xOf('t1')).toBe(2);
    await page().s.loadItem('o1');
    expect(xOf('t1')).toBe(3);
  });

  it('of two windows closed on one tab, the later stands', async () => {
    const [first, second] = [await open(), await open()];
    first.close({ tabs: [tab('t1', 2)] });
    second.close({ tabs: [tab('t1', 3)] });
    await page().s.loadItem('o1');
    expect(xOf('t1')).toBe(3);
  });

  it('hold a new tab, a deleted one never opened, a rename, the order and the deck', async () => {
    const p = page();
    await p.s.loadItem('o1');
    await p.s.loadTab('o1', 't1');
    p.close({
      tabs: [tab('t3', 5)],
      deletedIds: ['t2'],
      meta: { name: 'Two', tabs: [{ id: 't3', folder: 'F' }, { id: 't1' }], presentation: 'deck' },
    });
    await page().s.loadItem('o1');
    expect(disk.get('o1')).toMatchObject({ name: 'Two', presentation: 'deck' });
    expect(disk.get('o1')!.tabs.map((t) => [t.id, t.folder])).toEqual([
      ['t3', 'F'],
      ['t1', undefined],
    ]);
  });

  it('leave a rename, a deck and a tab another window changed since', async () => {
    const p = page();
    await p.s.loadItem('o1');
    p.close({ deletedIds: ['t2'], meta: { name: 'Mine', presentation: 'mine' } });
    disk.set('o1', {
      ...upsertTabWith(disk.get('o1')!, tab('t2', 9), 5000),
      name: 'Theirs',
      presentation: 'theirs',
    });
    await page().s.loadItem('o1');
    expect(disk.get('o1')).toMatchObject({ name: 'Theirs', presentation: 'theirs' });
    expect(xOf('t2')).toBe(9);
  });

  it('keep only what changed, so a tab holding large pictures fits', async () => {
    const src = 'data:'.padEnd(UNSAVED_EDIT_MAX_CHARS * 2, 'x');
    const picture = { id: 'p', x: 0, src };
    const with2 = (x: number) => tab('t1', x, { elements: [{ id: 'a', x }, picture] });
    disk.set('o1', upsertTabWith(disk.get('o1')!, with2(1), 1));
    (await open()).close({ tabs: [with2(2)] });
    expect(localStorage.getItem(kept()[0]!)!.length).toBeLessThan(1000);
    await page().s.loadItem('o1');
    expect(disk.get('o1')!.tabs[0]).toEqual(with2(2));
  });

  it('past the size, or with storage full, are left to the write alone', async () => {
    const p = await open();
    const huge = 'x'.repeat(UNSAVED_EDIT_MAX_CHARS);
    p.flush({ tabs: [tab('t1', 2, { pages: huge })] });
    expect(kept()).toEqual([]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    p.flush({ tabs: [tab('t2', 2)] });
    expect(kept()).toEqual([]);
    await settle();
    expect([xOf('t1'), xOf('t2')]).toEqual([2, 2]);
  });

  it('go with the item, wait in the Trash with it, and an unreadable one is dropped', async () => {
    (await open()).close({ tabs: [tab('t1', 2)] });
    disk.set('o1', { ...disk.get('o1')!, trashedAt: 9 });
    await expect(page().s.loadItem('o1')).rejects.toThrow('trashed');
    expect(kept()).toHaveLength(1);
    await page().s.deleteItem('o1');
    expect(kept()).toEqual([]);

    localStorage.setItem(
      'app-offline:unsaved:o2:5-x',
      '{"v":1,"tabs":[],"gone":[],"seen":[],"at":5}',
    );
    localStorage.setItem('app-offline:unsaved:o3:5-x', 'nonsense');
    await page().s.listItems();
    expect(kept()).toEqual([]);
  });

  it('naming files that never reached this browser are left out; ones still being stored wait', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let going = true;
    const leftOut = () => null;
    const files: Files = {
      onTheWay: () => going,
      missing: async (t) => (going && t.id === 't1' ? leftOut : null),
    };
    const p = await open(files);
    p.flush({ tabs: [tab('t1', 2)] });
    await settle();
    // Not written before its files, and kept for when they are in.
    expect(xOf('t1')).toBe(1);
    await p.s.loadItem('o1');
    expect(xOf('t1')).toBe(1);
    going = false;
    await p.s.loadItem('o1');
    expect(xOf('t1')).toBe(2);

    p.close({ tabs: [tab('t1', 3), tab('t2', 3)] });
    const gone: Files = {
      onTheWay: () => false,
      missing: async (t) => (t.id === 't1' ? leftOut : null),
    };
    await page(gone).s.loadItem('o1');
    expect([xOf('t1'), xOf('t2')]).toEqual([2, 3]);
    expect(kept()).toEqual([]);
  });

  it('naming files that never came go in without them where the product can say how', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const files: Files = {
      onTheWay: () => false,
      missing: async () => (t, stored) => ({ ...t, pages: stored!.pages }),
    };
    (await open(files)).close({
      tabs: [tab('t1', 2, { pages: 'lost' }), tab('t2', 1, { pages: 'lost' })],
    });
    await page(files).s.loadItem('o1');
    expect(disk.get('o1')!.tabs).toEqual([tab('t1', 2), tab('t2', 1)]);
    expect(kept()).toEqual([]);
  });

  it('hold a product’s own writes too, until it says they have landed', async () => {
    const p = await open();
    const landed = p.s.park('o1', ['card'], ++clock);
    await p.s.saveTab('o1', tab('t1', 2), ++clock);
    expect(kept()).toHaveLength(1);
    landed();
    expect(kept()).toEqual([]);

    p.s.park('o1', ['card'], ++clock);
    p.close({ tabs: [tab('t1', 3)] });
    const extra = vi.fn((rec: Rec, writes: unknown) => ({ ...rec, name: String(writes) }));
    await page(undefined, async () => extra).s.loadItem('o1');
    expect([disk.get('o1')!.name, xOf('t1')]).toEqual(['card', 3]);
    expect(kept()).toEqual([]);
  });

  describe('and a part of the product’s own, pressed just before', () => {
    const goes = () => {
      leaving.now = true;
      leaving.keeps.forEach((keep) => keep());
    };
    beforeEach(() => {
      leaving.now = false;
      leaving.keeps.clear();
      disk.set('o1', { ...disk.get('o1')!, settings: { style: 'plain', period: 90 } });
    });
    const settings = () => disk.get('o1')!.settings;

    it.each(['before the page went', 'as it goes'])(
      'is there at the next open: %s',
      async (when) => {
        const p = await open();
        p.stop();
        if (when === 'as it goes') goes();
        void p.s.savePart('o1', 'style', 'grid', ++clock);
        void p.s.savePart('o1', 'style', 'dots', ++clock);
        void p.s.savePart('o1', 'period', null, ++clock);
        goes();
        expect(kept()).toHaveLength(1);
        expect(settings()).toEqual({ style: 'plain', period: 90 });
        await page().s.loadItem('o1');
        expect(settings()).toEqual({ style: 'dots', period: null });
        expect(kept()).toEqual([]);
      },
    );

    it('is dropped once it lands, and keeps nothing while the page stays', async () => {
      const p = await open();
      const put = vi.spyOn(Storage.prototype, 'setItem');
      await p.s.savePart('o1', 'style', 'grid', ++clock);
      expect(put).not.toHaveBeenCalled();
      p.hold();
      const saving = p.s.savePart('o1', 'style', 'dots', ++clock);
      goes();
      expect(kept()).toHaveLength(1);
      await p.land();
      await saving;
      expect(kept()).toEqual([]);
      expect(settings()).toEqual({ style: 'dots', period: 90 });
    });

    it('leaves one another window changed since, and still brings back the rest', async () => {
      const p = await open();
      // Its own earlier save is what the next is made over.
      await p.s.savePart('o1', 'style', 'grid', ++clock);
      p.stop();
      void p.s.savePart('o1', 'style', 'dots', ++clock);
      void p.s.savePart('o1', 'period', 30, ++clock);
      goes();
      const rec = disk.get('o1')!;
      disk.set('o1', { ...rec, settings: { ...rec.settings, period: 7 }, savedAt: 5000 });
      await page().s.loadItem('o1');
      expect(settings()).toEqual({ style: 'dots', period: 7 });
      expect(disk.get('o1')!.savedAt).toBe(5000);
    });
  });

  // liveworkspace/docs/specs/004-index/one-explorer.md "Take Offline, Sync and Delete".
  it('a delete is kept until it lands, and forgotten by a new record under its id', async () => {
    const p = page();
    const presses = () => Object.keys(localStorage).filter((k) => k.includes(':pressed:'));
    p.hold();
    const going = p.s.deleteItem('o1');
    expect(presses()).toEqual(['app-offline:pressed:o1']);
    await p.land();
    await going;
    expect([disk.has('o1'), presses()]).toEqual([false, []]);
    localStorage.setItem('app-offline:pressed:o1', '{"gone":true,"at":1}');
    await p.s.offlinePutRecord({ id: 'o1', name: 'A', tabs: [], savedAt: 0 });
    expect(presses()).toEqual([]);
  });

  it('hash by content, whatever object holds it', () => {
    expect(contentHash({ a: 1, b: undefined })).toBe(contentHash({ a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
  });
});
