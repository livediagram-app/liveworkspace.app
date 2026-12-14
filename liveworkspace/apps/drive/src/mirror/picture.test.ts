// The picture a pass reads (liveworkspace/docs/specs/005-drive/drive.md "Cadence", "The picture"): what changed between
// whole reads, merged over the kept one, and each kind of change reaching Drive under it, with the index's own rules
// (a move and the Trash leave updatedAt alone, a rename and a save move it on).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRIVE_ITEM_MIN_WRITE_INTERVAL_MS, DRIVE_PASS_DEBOUNCE_MS } from '@liveworkspace/drive';
import { harness, nodeSql, PERSON, type Harness } from '../test-support';
import { BudgetSpent } from './meter';
import { MirrorStore } from './store';
import {
  DRIVE_PICTURE_FULL_MS,
  DRIVE_PICTURE_RECHECKS_MAX,
  DRIVE_PICTURE_SLACK_MS,
  pictureIndex,
} from './picture';

// Far enough on that what the last whole read saw is outside a read of what changed, and the next whole read not due.
const PAST_SLACK = DRIVE_PICTURE_SLACK_MS + 60_000;

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
});

afterEach(() => vi.restoreAllMocks());

// A pass far enough on that what the first read saw falls outside the next read of what changed.
async function settle() {
  h.clock.advance(PAST_SLACK);
  await h.pass();
  h.clock.advance(1000);
}

async function connected() {
  expect(await h.connect()).toEqual({ outcome: 'connected' });
  await h.runDue();
}

// The index's signal for changes that leave updatedAt alone, naming the items, then the pass it schedules (the
// debounce after it, about 30 s), never a whole read's 10 minutes.
async function signalled(itemIds: string[]) {
  await h.mirror.signal(PERSON, { itemIds });
  expect(h.alarm.at).toBe(h.clock.now() + DRIVE_PASS_DEBOUNCE_MS);
  h.clock.advance(DRIVE_PASS_DEBOUNCE_MS);
  await h.runDue();
}

// As the index does them: neither a move nor the Trash moves updatedAt on.
const quietly = {
  move: (id: string, folderId: string | null) => {
    h.index.items.get(id)!.folderId = folderId;
  },
  trash: (id: string) => {
    h.index.items.get(id)!.trashedAt = h.clock.now();
  },
  restore: (id: string) => {
    h.index.items.get(id)!.trashedAt = null;
  },
};

describe('between whole reads', () => {
  it('mirrors a new item, a save and a rename from what changed', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    const whole = h.index.wholeReads;

    h.clock.advance(1000);
    const b = h.index.addItem({ name: 'Second' });
    await h.pass();
    expect(h.fileOf(b.id)).toMatchObject({ name: 'Second.livediagram', trashed: false });

    h.clock.advance(DRIVE_ITEM_MIN_WRITE_INTERVAL_MS);
    h.doors.exports = [];
    h.index.edit(a.id, {});
    await h.pass();
    expect(h.doors.exports).toEqual([a.id]);

    h.clock.advance(1000);
    h.index.edit(a.id, { name: 'Flow 2' });
    await h.pass();
    expect(h.fileOf(a.id)!.name).toBe('Flow 2.livediagram');
    expect(h.index.wholeReads).toBe(whole);
  });

  it('follows the Trash, a restore and a delete for good without a whole read', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    const b = h.index.addItem({ name: 'Other' });
    await connected();
    const whole = h.index.wholeReads;

    await settle();
    quietly.trash(a.id);
    quietly.trash(b.id);
    await h.pass();
    expect(h.fileOf(a.id)!.trashed).toBe(true);
    expect(h.fileOf(b.id)!.trashed).toBe(true);

    // Out of the Trash: a, restored, is live again; b, deleted for good, stays in Drive's bin.
    quietly.restore(a.id);
    h.index.items.delete(b.id);
    await h.pass();
    expect(h.fileOf(a.id)!.trashed).toBe(false);
    expect(h.fileOf(b.id)!.trashed).toBe(true);
    expect(h.google.requests.some((r) => r.method === 'DELETE')).toBe(false);
    expect(h.index.wholeReads).toBe(whole);
  });

  it('mirrors folder changes from the folders it reads whole each pass', async () => {
    const work = h.index.addFolder('Work');
    await connected();
    const whole = h.index.wholeReads;
    h.clock.advance(1000);
    const plans = h.index.addFolder('Plans', work.id);
    h.index.folders.set(work.id, { ...work, name: 'Work 2', updatedAt: h.clock.now() });
    await h.pass();
    expect(h.folderFileOf(work.id)!.name).toBe('Work 2');
    expect(h.folderFileOf(plans.id)!.parents).toEqual([h.folderFileOf(work.id)!.id]);
    expect(h.index.wholeReads).toBe(whole);
  });

  // Work Tracker 1779: a move reached Drive only at the next whole read, up to 10 minutes on.
  it('moves an item between folders on the pass after its signal, reading only it', async () => {
    const work = h.index.addFolder('Work');
    const a = h.index.addItem({ name: 'Flow' });
    const b = h.index.addItem({ name: 'Other', folderId: work.id });
    await connected();
    const root = h.files().find((f) => f.appProperties.lwRoot)!;
    const whole = h.index.wholeReads;

    await settle();
    // A folder made and an item moved into it (the card's "Testing"), and one moved out to the top.
    const testing = h.index.addFolder('Testing');
    quietly.move(a.id, testing.id);
    quietly.move(b.id, null);
    const requests = h.index.requests;
    await signalled([a.id, b.id]);
    expect(h.fileOf(a.id)!.parents).toEqual([h.folderFileOf(testing.id)!.id]);
    expect(h.fileOf(b.id)!.parents).toEqual([root.id]);
    // What changed (3 pages) and the two named items, no whole read.
    expect(h.index.wholeReads).toBe(whole);
    expect(h.index.requests - requests).toBeLessThanOrEqual(3 + 2 + 2 * 2);
    // Taken in: the next pass reads neither again.
    expect(h.store.pictureRechecks()).toEqual([]);
  });

  it('bins the file of an item moved into a team, or deleted for good from the live list, on the next pass', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    const b = h.index.addItem({ name: 'Other' });
    await connected();
    const whole = h.index.wholeReads;

    await settle();
    // Into a team: the index answers it as not theirs. Deleted for good: gone. Both leave the person's lists.
    h.index.items.delete(a.id);
    h.index.items.delete(b.id);
    await signalled([a.id, b.id]);
    expect(h.fileOf(a.id)!.trashed).toBe(true);
    expect(h.fileOf(b.id)!.trashed).toBe(true);
    expect(h.google.requests.some((r) => r.method === 'DELETE')).toBe(false);
    expect(h.index.wholeReads).toBe(whole);
  });

  it('makes the file of an item moved out of a team, its updatedAt untouched, on the next pass', async () => {
    await connected();
    await settle();
    const whole = h.index.wholeReads;
    // A team's item, last saved long ago, moved into the person's own work.
    const a = h.index.addItem({ name: 'From the team', updatedAt: 1 });
    await signalled([a.id]);
    expect(h.fileOf(a.id)).toMatchObject({ name: 'From the team.livediagram', trashed: false });
    expect(h.index.wholeReads).toBe(whole);
  });

  it('takes a burst of moves in one pass: each read on its own up to the cap, past it one whole read', async () => {
    const work = h.index.addFolder('Work');
    const ids = Array.from(
      { length: DRIVE_PICTURE_RECHECKS_MAX + 5 },
      (_, i) => h.index.addItem({ name: `Item ${i}` }).id,
    );
    await connected();
    await settle();
    const few = ids.slice(0, DRIVE_PICTURE_RECHECKS_MAX);
    let whole = h.index.wholeReads;
    h.resetAlarmStats();
    // One signal per move, as the Explorer moves each item in its own request: the debounce gathers them.
    for (const id of few) {
      quietly.move(id, work.id);
      await h.mirror.signal(PERSON, { itemIds: [id] });
      h.clock.advance(1000);
    }
    h.clock.advance(DRIVE_PASS_DEBOUNCE_MS);
    await h.runDue();
    expect(h.alarmStats().alarms).toBe(1);
    expect(h.index.wholeReads).toBe(whole);
    for (const id of few) expect(h.fileOf(id)!.parents).toEqual([h.folderFileOf(work.id)!.id]);

    // More than the cap: one whole read, not one per move, and the store never holds more than one past the cap.
    await settle();
    whole = h.index.wholeReads;
    for (const id of ids) quietly.move(id, null);
    await h.mirror.signal(PERSON, { itemIds: ids });
    expect(h.store.pictureRechecks()).toHaveLength(DRIVE_PICTURE_RECHECKS_MAX + 1);
    h.clock.advance(DRIVE_PASS_DEBOUNCE_MS);
    await h.runDue();
    expect(h.index.wholeReads).toBe(whole + 1);
    const root = h.files().find((f) => f.appProperties.lwRoot)!;
    for (const id of ids) expect(h.fileOf(id)!.parents).toEqual([root.id]);
    expect(h.store.pictureRechecks()).toEqual([]);
  });

  it('reads whole on a signal that asks for it (a guest’s work merged in)', async () => {
    await connected();
    await settle();
    const whole = h.index.wholeReads;
    const merged = h.index.addItem({ name: 'From the guest', updatedAt: 1 });
    await h.mirror.signal(PERSON, { full: true });
    h.clock.advance(DRIVE_PASS_DEBOUNCE_MS);
    await h.runDue();
    expect(h.index.wholeReads).toBe(whole + 1);
    expect(h.fileOf(merged.id)).toBeDefined();
  });

  it('a save whose push came late still waits for the whole read, at most DRIVE_PICTURE_FULL_MS on', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    await settle();
    // Renamed with an updatedAt from before the slack: what changed can't see it, and nothing names it.
    h.index.edit(a.id, { name: 'Late', updatedAt: 1 });
    await h.pass();
    expect(h.fileOf(a.id)!.name).toBe('Flow.livediagram');
    h.clock.advance(DRIVE_PICTURE_FULL_MS);
    await h.pass();
    expect(h.fileOf(a.id)!.name).toBe('Late.livediagram');
  });

  it('reads whole when a folder an item was in is gone', async () => {
    const work = h.index.addFolder('Work');
    const a = h.index.addItem({ name: 'Flow', folderId: work.id });
    await connected();
    const whole = h.index.wholeReads;
    await settle();
    h.index.deleteFolderHere(work.id);
    await h.pass();
    const root = h.files().find((f) => f.appProperties.lwRoot)!;
    expect(h.fileOf(a.id)).toMatchObject({ trashed: false, parents: [root.id] });
    expect(h.index.wholeReads).toBe(whole + 1);
  });

  it('reads whole when more items left the Trash than it reads one by one', async () => {
    const ids = Array.from(
      { length: DRIVE_PICTURE_RECHECKS_MAX + 1 },
      (_, i) => h.index.addItem({ name: `Item ${i}`, trashedAt: 1 }).id,
    );
    await connected();
    const whole = h.index.wholeReads;
    await settle();
    for (const id of ids) quietly.restore(id);
    await h.pass();
    expect(h.index.wholeReads).toBe(whole + 1);
    for (const id of ids) expect(h.fileOf(id)!.trashed).toBe(false);
  });

  it('reads whole on Check now, and after the mirror itself changed the index', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    let whole = h.index.wholeReads;

    h.clock.advance(60_000);
    await h.mirror.check(PERSON);
    await h.runDue();
    expect(h.index.wholeReads).toBe(whole + 1);

    // Binned in Drive: the mirror trashes it in the index, and the pass after reads whole.
    whole = h.index.wholeReads;
    h.clock.advance(1000);
    h.google.userTrash(h.fileOf(a.id)!.id);
    await h.pass();
    expect(h.index.items.get(a.id)!.trashedAt).not.toBeNull();
    expect(h.index.wholeReads).toBeGreaterThan(whole);
    whole = h.index.wholeReads;
    h.clock.advance(1000);
    await h.pass();
    expect(h.index.wholeReads).toBe(whole);
  });
});

describe('what a pass reads', () => {
  it('reads a page or two at 2,000 items where a whole read takes every page', async () => {
    const store = new MirrorStore(nodeSql());
    const folders = Array.from({ length: 20 }, (_, i) => h.index.addFolder(`F${i}`).id);
    for (let i = 0; i < 2000; i++) {
      h.index.addItem({ name: `Item ${i}`, folderId: folders[i % 20]!, updatedAt: 1000 + i });
    }
    for (let i = 0; i < 30; i++) h.index.addItem({ name: `Old ${i}`, trashedAt: 5 });
    const index = pictureIndex(h.index.forPerson(PERSON), store, h.clock.now);
    const measure = async () => {
      const [requests, rows] = [h.index.requests, h.index.rowsRead];
      const picture = await index.picture();
      return { requests: h.index.requests - requests, rows: h.index.rowsRead - rows, picture };
    };

    const whole = await measure();
    expect(whole.picture.items).toHaveLength(2000);
    // A save on three items, half a minute on.
    h.clock.advance(30_000);
    for (const id of [...h.index.items.keys()].slice(0, 3)) h.index.edit(id, {});
    const changed = await measure();
    console.info(
      `[drive picture] 2,000 items: whole ${whole.requests} requests / ${whole.rows} rows, ` +
        `what changed ${changed.requests} requests / ${changed.rows} rows`,
    );
    expect(whole).toMatchObject({ requests: 12, rows: 2050 });
    expect(changed).toMatchObject({ requests: 3, rows: 53 });
    expect(new Set(changed.picture.items.map((i) => i.id))).toEqual(
      new Set(whole.picture.items.map((i) => i.id)),
    );
    // The slack looks back past the last read; the whole read comes back when due.
    expect(DRIVE_PICTURE_SLACK_MS).toBeGreaterThan(0);
    h.clock.advance(DRIVE_PICTURE_FULL_MS);
    expect((await measure()).requests).toBe(12);
  });

  // Work Tracker 425: a picture past what one pass may read finishes over several, and none of them sees half of it.
  it('reads a picture bigger than a pass over several, never handing out a half-read one', async () => {
    const store = new MirrorStore(nodeSql());
    h.index.pageSize = 10;
    const folder = h.index.addFolder('Work').id;
    for (let i = 0; i < 55; i++)
      h.index.addItem({ name: `Item ${i}`, folderId: i % 2 ? folder : null, updatedAt: 1000 + i });
    for (let i = 0; i < 12; i++) h.index.addItem({ name: `Old ${i}`, trashedAt: 50 + i });
    h.clock.advance(DRIVE_PICTURE_FULL_MS);
    // 6 pages of items, 1 of folders and 2 of the Trash: 9 pages, 4 a pass.
    const pass = () => pictureIndex(h.index.forPerson(PERSON), store, h.clock.now, 4);
    const marks: string[] = [];
    for (let i = 0; i < 2; i++) {
      await expect(pass().picture()).rejects.toThrow(BudgetSpent);
      marks.push(store.pictureReadMark());
      h.clock.advance(1000);
    }
    expect(new Set(marks).size).toBe(2);
    expect(store.pictureState()).toBeNull();
    // Meanwhile: one item saved, one made, one trashed and one restored, all after the read began.
    const [first, second] = [...h.index.items.keys()];
    h.index.edit(first!, { name: 'Saved meanwhile' });
    const made = h.index.addItem({ name: 'Made meanwhile' });
    const restored = [...h.index.items.values()].find((i) => i.trashedAt !== null)!.id;
    quietly.trash(second!);
    quietly.restore(restored);
    const picture = await pass().picture();
    expect(store.pictureRead()).toBeNull();
    expect(store.pictureReadMark()).toBe('');
    const live = new Map(picture.items.map((i) => [i.id, i]));
    expect(live.size).toBe(55 + 1 - 1 + 1);
    expect(live.get(first!)!.name).toBe('Saved meanwhile');
    expect(live.has(made.id)).toBe(true);
    expect(live.has(second!)).toBe(false);
    expect(live.has(restored)).toBe(true);
    expect(picture.trash.map((t) => t.id)).toContain(second);
    expect(picture.folders.map((f) => f.id)).toEqual([folder]);
    expect(h.index.wholeReads).toBe(1);
    // Kept as one whole read: the next read is of what changed.
    expect(store.keptPicture().items.size).toBe(live.size);
    await pass().picture();
    expect(h.index.wholeReads).toBe(1);
  });

  it('drops a whole read in progress when the mirror writes to the index, and starts it afresh', async () => {
    const store = new MirrorStore(nodeSql());
    h.index.pageSize = 10;
    for (let i = 0; i < 40; i++) h.index.addItem({ name: `Item ${i}`, updatedAt: 1000 + i });
    const pass = () => pictureIndex(h.index.forPerson(PERSON), store, h.clock.now, 2);
    await expect(pass().picture()).rejects.toThrow(BudgetSpent);
    expect(store.pictureRead()).not.toBeNull();
    const [id] = [...h.index.items.keys()];
    await pass().renameItem(id!, 'Renamed');
    expect(store.pictureRead()).toBeNull();
    expect(store.stagedPicture()).toEqual({ items: [], folders: [], trash: [] });
    // A page from the dropped read lands on nothing.
    expect(store.addPicturePage(1, 'items', [], null)).toBe(false);
    h.clock.advance(1000);
    await expect(pass().picture()).rejects.toThrow(BudgetSpent);
    expect(h.index.wholeReads).toBe(2);
  });

  it('stages nothing from a page that lands after its read was dropped', async () => {
    const store = new MirrorStore(nodeSql());
    h.index.addItem({ name: 'Flow' });
    const raw = h.index.forPerson(PERSON);
    // A write elsewhere drops the read while its page is on the way.
    const racing = {
      ...raw,
      picturePage: async (...args: Parameters<typeof raw.picturePage>) => {
        const page = await raw.picturePage(...args);
        store.stalePicture();
        return page;
      },
    };
    await expect(pictureIndex(racing, store, h.clock.now).picture()).rejects.toThrow(BudgetSpent);
    expect(store.pictureRead()).toBeNull();
    expect(store.stagedPicture()).toEqual({ items: [], folders: [], trash: [] });
  });

  it('reads whole again when what changed during a long read cannot be trusted', async () => {
    const store = new MirrorStore(nodeSql());
    h.index.pageSize = 10;
    const work = h.index.addFolder('Work').id;
    for (let i = 0; i < 30; i++)
      h.index.addItem({ name: `Item ${i}`, folderId: work, updatedAt: 1000 + i });
    h.clock.advance(DRIVE_PICTURE_FULL_MS);
    const pass = () => pictureIndex(h.index.forPerson(PERSON), store, h.clock.now, 3);
    await expect(pass().picture()).rejects.toThrow(BudgetSpent);
    h.clock.advance(1000);
    // The folder every item read so far was in goes: they move up untouched, which what changed can't show.
    h.index.deleteFolderHere(work);
    await expect(pass().picture()).rejects.toThrow(BudgetSpent);
    expect(store.pictureRead()).toBeNull();
    expect(store.pictureState()!.fullAt).toBe(0);
    h.clock.advance(1000);
    const picture = await pictureIndex(h.index.forPerson(PERSON), store, h.clock.now).picture();
    expect(picture.items.every((i) => i.folderId === null)).toBe(true);
    expect(h.index.wholeReads).toBe(2);
  });

  it('reads each named item once, only when what changed did not bring it, and keeps one named again meanwhile', async () => {
    const store = new MirrorStore(nodeSql());
    const work = h.index.addFolder('Work').id;
    // Saved long ago, so only what is done to them below can bring them into a read of what changed.
    const [a, b, c] = ['A', 'B', 'C'].map((name) => h.index.addItem({ name, updatedAt: 1 }).id);
    const index = pictureIndex(h.index.forPerson(PERSON), store, h.clock.now);
    await index.picture();
    h.clock.advance(PAST_SLACK);
    // a moved; b moved and renamed (what changed brings it); c moved, then trashed (the Trash says so).
    quietly.move(a!, work);
    h.index.edit(b!, { name: 'B2', folderId: work });
    quietly.trash(c!);
    store.addPictureRechecks([a!, b!, c!], h.clock.now(), DRIVE_PICTURE_RECHECKS_MAX + 1);
    const [requests, rows] = [h.index.requests, h.index.rowsRead];
    const picture = await index.picture();
    // The three lists and a alone.
    expect(h.index.requests - requests).toBe(4);
    expect(h.index.rowsRead - rows).toBe(1 + 1 + 1 + 1);
    const live = new Map(picture.items.map((i) => [i.id, i]));
    expect(live.get(a!)!.folderId).toBe(work);
    expect(live.get(b!)).toMatchObject({ name: 'B2', folderId: work });
    expect(live.has(c!)).toBe(false);
    expect(store.pictureRechecks()).toEqual([]);

    // Named again while a read is on its way: that later signal stays for the next read.
    const raw = h.index.forPerson(PERSON);
    const racing = {
      ...raw,
      readItem: async (id: string) => {
        const item = await raw.readItem(id);
        store.addPictureRechecks([id], h.clock.now() + 1, DRIVE_PICTURE_RECHECKS_MAX + 1);
        return item;
      },
    };
    h.clock.advance(1000);
    quietly.move(a!, null);
    store.addPictureRechecks([a!], h.clock.now(), DRIVE_PICTURE_RECHECKS_MAX + 1);
    await pictureIndex(racing, store, h.clock.now).picture();
    expect(store.pictureRechecks()).toEqual([{ id: a!, at: h.clock.now() + 1 }]);
  });

  it('takes in an item moved during a whole read over several passes, and drops those named before it began', async () => {
    const store = new MirrorStore(nodeSql());
    h.index.pageSize = 10;
    const work = h.index.addFolder('Work').id;
    for (let i = 0; i < 30; i++) h.index.addItem({ name: `Item ${i}`, updatedAt: 1000 + i });
    const first = [...h.index.items.keys()].at(-1)!;
    // Named before the read begins: the read itself sees where it went.
    store.addPictureRechecks([first], h.clock.now(), DRIVE_PICTURE_RECHECKS_MAX + 1);
    h.clock.advance(1000);
    const pass = () => pictureIndex(h.index.forPerson(PERSON), store, h.clock.now, 2);
    await expect(pass().picture()).rejects.toThrow(BudgetSpent);
    expect(store.pictureRechecks()).toEqual([]);
    // Moved after its page was read (the newest items page first), and named.
    h.clock.advance(1000);
    quietly.move(first, work);
    store.addPictureRechecks([first], h.clock.now(), DRIVE_PICTURE_RECHECKS_MAX + 1);
    let picture;
    for (let i = 0; i < 5 && !picture; i++) {
      h.clock.advance(1000);
      picture = await pass()
        .picture()
        .catch((err: unknown) => {
          if (err instanceof BudgetSpent) return undefined;
          throw err;
        });
    }
    expect(picture!.items.find((i) => i.id === first)!.folderId).toBe(work);
    expect(h.index.wholeReads).toBe(1);
    expect(store.pictureRechecks()).toEqual([]);
  });

  it('reads whole with nothing kept, and keeps only what differs', async () => {
    const store = new MirrorStore(nodeSql());
    const index = pictureIndex(h.index.forPerson(PERSON), store, h.clock.now);
    h.index.addItem({ name: 'Flow' });
    await index.picture();
    expect(h.index.wholeReads).toBe(1);
    await index.picture();
    expect(h.index.wholeReads).toBe(1);
    // Forgotten (an account switch): whole again.
    store.clearRows();
    await index.picture();
    expect(h.index.wholeReads).toBe(2);
    await index.picture({ full: true });
    expect(h.index.wholeReads).toBe(3);
  });
});
