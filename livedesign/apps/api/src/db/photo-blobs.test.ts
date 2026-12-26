import { describe, expect, it, vi, type Mock } from 'vitest';
import { PHOTO_SWEEP_GRACE_MS } from '@livedesign/photo-engine';
import { sqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import {
  designBlobIds,
  heldBlobs,
  PHOTO_SWEEP_TABS,
  photoBlobKey,
  recordBlobs,
  releaseBlobs,
  storeBlobs,
  sweepDesignPhotoBlobs,
  tabHoldsBlobs,
  tabKeepsBlobs,
} from './photo-blobs';
import { deleteTabRow, upsertTab } from './tabs';

// The photo blob store's bookkeeping (docs/specs/031-photo/photo-store.md): bytes shared by content in one
// bucket, each design's refs in its own store, and a marker per design beside the bytes, so the bytes go only once
// no design holds them. Two designs here are two SQLite stores sharing one in-memory bucket, as two Durable
// Objects share PHOTO_BLOBS.

function bucket() {
  const store = new Map<string, Uint8Array>();
  return {
    store,
    put: vi.fn(async (key: string, bytes: Uint8Array) => void store.set(key, bytes)),
    delete: vi.fn(async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) store.delete(key);
    }),
    list: vi.fn(async ({ prefix, limit }: { prefix: string; limit?: number }) => ({
      objects: [...store.keys()]
        .filter((k) => k.startsWith(prefix))
        .slice(0, limit ?? 1000)
        .map((key) => ({ key, uploaded: new Date() })),
    })),
  };
}

function design(id: string, shared: ReturnType<typeof bucket>) {
  const db = sqliteD1({ PHOTO_BLOBS: shared } as unknown as Partial<Env>);
  db.sql
    .prepare(
      'INSERT INTO test_designs (id, owner_id, name, saved_at, created_at) VALUES (?, ?, ?, 1, 1)',
    )
    .run(id, 'owner', id);
  return db;
}

const blob = (id: string) => ({ id, type: 'image/png', size: 10 });
const markers = (b: ReturnType<typeof bucket>) =>
  [...b.store.keys()].filter((k) => k.startsWith('photo-refs/')).sort();

describe('photo blob refs and markers', () => {
  it("marks a blob once per design, before the design's first ref", async () => {
    const b = bucket();
    const a = design('A', b);
    await recordBlobs(a.env, 'A', 't1', [blob('x')]);
    await recordBlobs(a.env, 'A', 't2', [blob('x')]);
    expect(markers(b)).toEqual(['photo-refs/x/A']);
    expect([...(await tabHoldsBlobs(a.env, 't2', ['x', 'y']))]).toEqual(['x']);
  });

  it('keeps the bytes while another design still holds the blob', async () => {
    const b = bucket();
    b.store.set(photoBlobKey('x'), new Uint8Array([1]));
    const a = design('A', b);
    const c = design('C', b);
    await recordBlobs(a.env, 'A', 't1', [blob('x')]);
    await recordBlobs(c.env, 'C', 't9', [blob('x')]);
    expect(await releaseBlobs(a.env, 'A', ['x'])).toBe(0);
    expect(b.store.has(photoBlobKey('x'))).toBe(true);
    expect(await releaseBlobs(c.env, 'C', ['x'])).toBe(1);
    expect(b.store.has(photoBlobKey('x'))).toBe(false);
    expect(markers(b)).toEqual([]);
  });

  it('lets go of thousands of blobs, in deletes of at most the 1000 keys R2 takes', async () => {
    const b = bucket();
    const remove = b.delete.getMockImplementation()!;
    b.delete.mockImplementation(async (keys) => {
      if (Array.isArray(keys) && keys.length > 1000) throw new Error('too many keys');
      await remove(keys);
    });
    const ids = Array.from({ length: 1200 }, (_, i) => `b${i}`);
    for (const id of ids) {
      b.store.set(photoBlobKey(id), new Uint8Array([1]));
      b.store.set(`photo-refs/${id}/A`, new Uint8Array());
    }
    const a = design('A', b);
    expect(await releaseBlobs(a.env, 'A', ids)).toBe(1200);
    expect(b.store.size).toBe(0);
  });

  it('logs a failed release and keeps the bytes', async () => {
    const b = bucket();
    b.store.set(photoBlobKey('x'), new Uint8Array([1]));
    const a = design('A', b);
    b.list.mockRejectedValueOnce(new Error('r2 down'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await releaseBlobs(a.env, 'A', ['x'])).toBe(0);
    expect(b.store.has(photoBlobKey('x'))).toBe(true);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("the design's daily sweep", () => {
  const photoTab = (id: string, ...blobs: string[]) =>
    ({
      id,
      name: id,
      elements: [],
      photos: blobs.length
        ? { layers: [{ id: 'l', kind: 'pixel', tiles: blobs.map((b) => ({ blob: b })) }] }
        : undefined,
    }) as never;

  it("drops a ref its tab no longer names once it is past the grace, then the blob's bytes", async () => {
    const b = bucket();
    b.store.set(photoBlobKey('x'), new Uint8Array([1]));
    const a = design('A', b);
    await upsertTab(a.env, 'A', photoTab('t1'), 0);
    const old = Date.now() - PHOTO_SWEEP_GRACE_MS - 1;
    await recordBlobs(a.env, 'A', 't1', [blob('x')], old);
    const swept = await sweepDesignPhotoBlobs(a.env, 'A', Date.now());
    expect(swept).toEqual({ refs: 1, blobs: 1 });
    expect(await designBlobIds(a.env)).toEqual([]);
    expect(b.store.has(photoBlobKey('x'))).toBe(false);
  });

  it("keeps a mesh a model page's part names, past the grace", async () => {
    const b = bucket();
    const mesh = 'MMMMMMMMMMMMMMMMMMMMMM';
    b.store.set(photoBlobKey(mesh), new Uint8Array([1]));
    const a = design('A', b);
    const tab = {
      id: 't1',
      name: 't1',
      elements: [],
      models: {
        p1: {
          parts: [
            { id: 'm', shape: 'mesh', mesh, size: [10, 10, 10], at: [0, 0, 0], colour: '#000000' },
          ],
        },
      },
    } as never;
    await upsertTab(a.env, 'A', tab, 0);
    await recordBlobs(a.env, 'A', 't1', [blob(mesh)], Date.now() - PHOTO_SWEEP_GRACE_MS - 1);
    expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 0, blobs: 0 });
    expect(b.store.has(photoBlobKey(mesh))).toBe(true);
  });

  it('keeps a young ref, even one its tab does not name yet', async () => {
    const b = bucket();
    const a = design('A', b);
    await upsertTab(a.env, 'A', photoTab('t1'), 0);
    await recordBlobs(a.env, 'A', 't1', [blob('x')]);
    expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 0, blobs: 0 });
    expect(await designBlobIds(a.env)).toEqual(['x']);
  });

  // A snapshot as the design's file holds it: each tab's body a JSON string inside the envelope.
  const snapshotNaming = (
    a: ReturnType<typeof design>,
    id: string,
    tabs: { id: string; blobs: string[] }[],
  ) => {
    const file = JSON.stringify({
      format: 'livedesign.design',
      tabs: tabs.map((t) => ({
        id: t.id,
        name: t.id,
        data: JSON.stringify(photoTab(t.id, ...t.blobs)),
      })),
    });
    a.sql
      .prepare(
        `INSERT INTO snapshots (id, item_id, kind, bytes, chunks, created_at)
         VALUES (?, 'A', 'manual', ?, 1, 1)`,
      )
      .run(id, file.length);
    a.sql
      .prepare('INSERT INTO snapshot_chunks (snapshot_id, seq, data) VALUES (?, 0, ?)')
      .run(id, file);
  };
  const X = 'x'.repeat(22);
  const Y = 'y'.repeat(22);
  const Z = 'z'.repeat(22);

  // A revert puts the snapshot's tabs back under their own ids and reads their pixels through these refs: the sweep
  // took them once the tab moved on (or went), so the reverted photo was broken.
  it('keeps every ref to a blob a kept snapshot names, a gone tab too, until the snapshot goes', async () => {
    const b = bucket();
    for (const id of [X, Y, Z]) b.store.set(photoBlobKey(id), new Uint8Array([1]));
    const a = design('A', b);
    await upsertTab(a.env, 'A', photoTab('t1'), 0);
    const old = Date.now() - PHOTO_SWEEP_GRACE_MS - 1;
    await recordBlobs(a.env, 'A', 't1', [blob(X), blob(Z)], old);
    await recordBlobs(a.env, 'A', 'gone', [blob(Y)], old);
    snapshotNaming(a, 's1', [
      { id: 't1', blobs: [X] },
      { id: 'gone', blobs: [Y] },
    ]);
    // Z only the tab held, and no longer names: it goes. X and Y a kept snapshot names: they stay.
    expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 1, blobs: 1 });
    expect((await designBlobIds(a.env)).sort()).toEqual([X, Y]);
    expect(b.store.has(photoBlobKey(X)) && b.store.has(photoBlobKey(Y))).toBe(true);
    // The snapshot goes (its record with it): the next run lets them go.
    a.sql.prepare("DELETE FROM snapshots WHERE id = 's1'").run();
    expect(a.sql.prepare('SELECT COUNT(*) AS n FROM snapshot_photo_blobs').get()!.n).toBe(0);
    expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 2, blobs: 2 });
    expect(await designBlobIds(a.env)).toEqual([]);
  });

  it('reads a snapshot once, and nothing on a run with no ref past the grace', async () => {
    const b = bucket();
    const a = design('A', b);
    await upsertTab(a.env, 'A', photoTab('t1'), 0);
    await recordBlobs(a.env, 'A', 't1', [blob(X)]);
    snapshotNaming(a, 's1', [{ id: 't1', blobs: [X] }]);
    const records = () => a.sql.prepare('SELECT COUNT(*) AS n FROM snapshot_photo_blobs').get()!.n;
    expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 0, blobs: 0 });
    expect(records()).toBe(0);
    const later = Date.now() + PHOTO_SWEEP_GRACE_MS + 1;
    expect(await sweepDesignPhotoBlobs(a.env, 'A', later)).toEqual({ refs: 0, blobs: 0 });
    expect(a.sql.prepare('SELECT image_ids FROM snapshot_photo_blobs').all()).toEqual([
      { image_ids: JSON.stringify([X]) },
    ]);
  });

  it("leaves a deleted tab's refs to the sweep, so a revert can read them", async () => {
    const b = bucket();
    const a = design('A', b);
    await upsertTab(a.env, 'A', photoTab('t1', X), 0);
    await upsertTab(a.env, 'A', photoTab('t2'), 0);
    await recordBlobs(a.env, 'A', 't1', [blob(X)]);
    await deleteTabRow(a.env, 'A', 't1');
    expect([...(await tabHoldsBlobs(a.env, 't1', [X]))]).toEqual([X]);
  });

  it('drops every old ref of a tab that is gone', async () => {
    const b = bucket();
    const a = design('A', b);
    const old = Date.now() - PHOTO_SWEEP_GRACE_MS - 1;
    await recordBlobs(a.env, 'A', 'gone', [blob('x'), blob('y')], old);
    expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 2, blobs: 2 });
  });

  // Its tabs all naming their old refs, the first 200 were read every day and the rest never.
  it('reads every tab in turn when more hold old refs than one run reads', async () => {
    const b = bucket();
    const a = design('A', b);
    const live = 'L'.repeat(22);
    const old = Date.now() - PHOTO_SWEEP_GRACE_MS - 1;
    for (let i = 0; i <= PHOTO_SWEEP_TABS; i++) {
      const id = `t${String(i).padStart(4, '0')}`;
      const layer = { name: 'L', layerKind: 'pixel', pixels: { tiles: { '0.0': live } } };
      const photos = {
        p1: { width: 10, height: 10, layers: [{ ...layer, id: 'ly-00000001' }] },
      };
      await upsertTab(a.env, 'A', { id, name: id, elements: [], photos } as never, i);
      await recordBlobs(a.env, 'A', id, [blob(live)], old);
    }
    const last = `t${String(PHOTO_SWEEP_TABS).padStart(4, '0')}`;
    await recordBlobs(a.env, 'A', last, [blob('x')], old);
    const day = PHOTO_SWEEP_GRACE_MS;
    const runs = [
      await sweepDesignPhotoBlobs(a.env, 'A', Date.now()),
      await sweepDesignPhotoBlobs(a.env, 'A', Date.now() + day),
    ];
    expect(runs.reduce((n, r) => n + r.refs, 0)).toBe(1);
    expect((await designBlobIds(a.env)).sort()).toEqual([live]);
  });
});

// docs/specs/031-photo/photo-store.md "Retention": a ref always has its bytes, whatever crosses it.
describe('a blob taken up while it is let go', () => {
  const old = () => Date.now() - PHOTO_SWEEP_GRACE_MS - 1;
  const bytes = new Uint8Array([1]);
  const upload = (id: string) => [{ ...blob(id), bytes }];
  const whole = async (b: ReturnType<typeof bucket>, a: ReturnType<typeof design>, id: string) => {
    expect((await designBlobIds(a.env)).includes(id)).toBe(true);
    expect(markers(b)).toContain(`photo-refs/${id}/A`);
    expect(b.store.has(photoBlobKey(id))).toBe(true);
  };
  // Holds the first call of a bucket method until it is let through.
  const hold = (method: { mockImplementation: unknown }, on: (arg: unknown) => boolean) => {
    const fn = method as Mock<(...args: unknown[]) => Promise<unknown>>;
    const was = fn.getMockImplementation()!;
    let open = () => {};
    const gate = new Promise<void>((r) => (open = r));
    let reached = () => {};
    const at = new Promise<void>((r) => (reached = r));
    let first = true;
    fn.mockImplementation(async (...args: unknown[]) => {
      if (first && on(args[0])) {
        first = false;
        reached();
        await gate;
      }
      return was(...args);
    });
    return { at, open };
  };

  it('keeps one the same design uploads again as its sweep releases it', async () => {
    for (const step of ['marker', 'bytes'] as const) {
      const b = bucket();
      const a = design('A', b);
      await storeBlobs(a.env, 'A', 't1', upload('x'), null);
      a.sql.prepare('UPDATE photo_blob_refs SET created_at = ?').run(old());
      const key = step === 'marker' ? 'photo-refs/x/A' : photoBlobKey('x');
      const held = hold(b.delete, (k) => Array.isArray(k) && k[0] === key);
      const sweep = sweepDesignPhotoBlobs(a.env, 'A', Date.now());
      await held.at;
      const again = storeBlobs(a.env, 'A', 't1', upload('x'), null);
      await new Promise((r) => setTimeout(r, 5));
      held.open();
      await Promise.all([sweep, again]);
      await whole(b, a, 'x');
    }
  });

  it('passes by one being uploaded as the sweep starts', async () => {
    const b = bucket();
    const a = design('A', b);
    await storeBlobs(a.env, 'A', 't1', upload('x'), null);
    a.sql.prepare('UPDATE photo_blob_refs SET created_at = ?').run(old());
    const held = hold(b.put, (k) => k === photoBlobKey('x'));
    const again = storeBlobs(a.env, 'A', 't1', upload('x'), null);
    await held.at;
    await sweepDesignPhotoBlobs(a.env, 'A', Date.now());
    held.open();
    expect(await again).toBe(true);
    await whole(b, a, 'x');
  });

  it('keeps one another design uploads between the look for markers and the delete', async () => {
    const b = bucket();
    const a = design('A', b);
    const c = design('C', b);
    await storeBlobs(c.env, 'C', 't9', upload('x'), null);
    const held = hold(b.delete, (k) => Array.isArray(k) && k[0] === photoBlobKey('x'));
    const release = releaseBlobs(c.env, 'C', ['x']);
    await held.at;
    const taken = storeBlobs(a.env, 'A', 't1', upload('x'), null);
    await new Promise((r) => setTimeout(r, 5));
    held.open();
    await Promise.all([release, taken]);
    await whole(b, a, 'x');
    expect([...b.store.keys()].filter((k) => k.startsWith('photo-release/'))).toEqual([]);
  });

  it('leaves one just answered as held for another day', async () => {
    const b = bucket();
    const a = design('A', b);
    for (const ask of [heldBlobs, tabKeepsBlobs]) {
      await storeBlobs(a.env, 'A', 't1', upload('x'), null);
      a.sql.prepare('UPDATE photo_blob_refs SET created_at = ?').run(old());
      await ask(a.env, 't1', ['x']);
      expect(await sweepDesignPhotoBlobs(a.env, 'A', Date.now())).toEqual({ refs: 0, blobs: 0 });
      await whole(b, a, 'x');
    }
  });

  it('keeps nothing of an upload past the cap', async () => {
    const b = bucket();
    const a = design('A', b);
    expect(await storeBlobs(a.env, 'A', 't1', upload('x'), 5)).toBe(false);
    expect(b.store.size).toBe(0);
  });
});
