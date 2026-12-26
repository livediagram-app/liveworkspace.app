// @vitest-environment jsdom

// docs/specs/020-import-export/README.md "Photo and model files": a JSON export carries the files its photo and
// model pages name, and an import stores them for the tab it lands on.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhotoBlobEntry } from '@livedesign/api-schema';
import { tabTextWithFiles, tabToJsonText, type Tab } from '@livedesign/design';
import { blobIdOf, newLayerId, type Photo } from '@livedesign/photo-engine';

const store = vi.hoisted(() => ({
  held: new Map<string, Map<string, { type: string; bytes: Uint8Array }>>(),
  refuse: null as { status: number; code: string } | null,
}));
vi.mock('./photo-editor/blob-client', async (orig) => {
  const real = await orig<typeof import('./photo-editor/blob-client')>();
  const of = (tabId: string) =>
    store.held.get(tabId) ?? new Map<string, { type: string; bytes: Uint8Array }>();
  const check = () => {
    if (store.refuse) throw new real.PhotoBlobError(store.refuse.status, store.refuse.code);
  };
  return {
    ...real,
    fetchBlob: async (_s: unknown, tabId: string, id: string) => {
      const got = of(tabId).get(id);
      return got ? new Blob([got.bytes as Uint8Array<ArrayBuffer>], { type: got.type }) : null;
    },
    blobsHeld: async (_s: unknown, tabId: string, ids: string[]) =>
      new Set(ids.filter((id) => of(tabId).has(id))),
    uploadBlobs: async (_s: unknown, tabId: string, entries: PhotoBlobEntry[]) => {
      check();
      const map = of(tabId);
      for (const e of entries) map.set(e.id, { type: e.type, bytes: e.bytes });
      store.held.set(tabId, map);
    },
    adoptBlobs: async (_s: unknown, tabId: string, from: { tabId: string }, ids: string[]) => {
      if (!store.held.has(from.tabId)) throw new real.PhotoBlobError(403, 'forbidden');
      const map = of(tabId);
      const got = ids.filter((id) => of(from.tabId).has(id));
      for (const id of got) map.set(id, of(from.tabId).get(id)!);
      store.held.set(tabId, map);
      return new Set(got);
    },
  };
});
vi.mock('./offline/offline-ids', () => ({ isOfflineId: async () => false }));

const { missingFilesLine, readTabFiles, storeTabFiles } = await import('./tab-files');
const { parseImportedTab } = await import('./import-tab');
const { mergeImportedTab } = await import('./import-merge');
const { photoUploads } = await import('./photo-editor/upload-queue');

const scope = { ownerId: 'p1', designId: 'd1', shareCode: null };
const png = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, n, n, n]);

let ids: { tile: string; mask: string; source: string; preview: string };
let tab: Tab;

beforeEach(async () => {
  store.refuse = null;
  store.held.clear();
  const bytes = { tile: png(1), mask: png(2), source: png(3), preview: png(4) };
  ids = {
    tile: await blobIdOf(bytes.tile),
    mask: await blobIdOf(bytes.mask),
    source: await blobIdOf(bytes.source),
    preview: await blobIdOf(bytes.preview),
  };
  store.held.set(
    'src',
    new Map(
      (Object.keys(ids) as (keyof typeof ids)[]).map((k) => [
        ids[k],
        { type: 'image/png', bytes: bytes[k] },
      ]),
    ),
  );
  const photo: Photo = {
    width: 512,
    height: 512,
    preview: ids.preview,
    layers: [
      {
        id: newLayerId(),
        layerKind: 'pixel',
        name: 'Picture',
        pixels: {
          tiles: { '0.0': ids.tile },
          source: { blob: ids.source, width: 512, height: 512 },
        },
        mask: { pixels: { tiles: { '0.0': ids.mask } } },
      },
    ],
  };
  tab = {
    id: 'src',
    name: 'Shoot',
    elements: [],
    pages: [{ id: 'pg', orientation: 'portrait', kind: 'photo' }],
    photos: { pg: photo },
  } as unknown as Tab;
});
afterEach(() => vi.restoreAllMocks());

const exported = async () => {
  const read = await readTabFiles(tab, scope);
  return { ...read, text: tabTextWithFiles(tabToJsonText(tab), read.files).join('') };
};
const parsed = (text: string) => {
  const got = parseImportedTab(text);
  if (!got.ok) throw new Error(got.error);
  return got;
};

describe('a photo tab exported as JSON and imported', () => {
  it('brings its tiles, source, mask and preview to the tab it lands on', async () => {
    const out = await exported();
    expect(out.missing).toBe(0);
    store.held.delete('src'); // another design: nothing to take from.
    const got = parsed(out.text);
    expect(await storeTabFiles(got.tab, got.files, 'dest', scope)).toEqual({
      ok: true,
      missing: 0,
    });
    expect(new Set(store.held.get('dest')!.keys())).toEqual(new Set(Object.values(ids)));
    expect(store.held.get('dest')!.get(ids.mask)!.bytes).toEqual(png(2));
    const landed = mergeImportedTab({ id: 'dest', name: 'Tab 1', elements: [] }, got.tab);
    expect(landed.photos!.pg!.layers[0]).toMatchObject({ pixels: { tiles: { '0.0': ids.tile } } });
  });

  it('counts a file it cannot read, and carries the rest', async () => {
    store.held.get('src')!.delete(ids.source);
    const out = await exported();
    expect(out.missing).toBe(1);
    expect(out.files).toHaveLength(3);
    expect(missingFilesLine(1, 'export')).toMatch(/^1 file couldn't be added/);
  });

  it('carries a file still on its way to the store', async () => {
    store.held.get('src')!.delete(ids.tile);
    vi.spyOn(photoUploads, 'pendingEntry').mockImplementation((_t, id) =>
      id === ids.tile ? { id, type: 'image/png', bytes: png(1) } : undefined,
    );
    expect((await exported()).missing).toBe(0);
  });

  it('leaves out a file whose bytes are not what its id says, and says so', async () => {
    const out = await exported();
    store.held.delete('src');
    const files = out.files.map((f) =>
      f.id === ids.mask ? { ...f, data: btoa(String.fromCharCode(...png(9))) } : f,
    );
    expect(await storeTabFiles(tab, [null, 7, ...files], 'dest', scope)).toEqual({
      ok: true,
      missing: 1,
    });
    expect(store.held.get('dest')!.has(ids.mask)).toBe(false);
  });

  it('takes copied text from the tab it was copied from, in the same design', async () => {
    const got = parsed(tabToJsonText(tab));
    expect(await storeTabFiles(got.tab, got.files, 'dest', scope)).toEqual({
      ok: true,
      missing: 0,
    });
    store.held.clear();
    expect(await storeTabFiles(got.tab, got.files, 'dest', scope)).toEqual({
      ok: true,
      missing: 4,
    });
  });

  it('imports nothing when the store refuses, and says why', async () => {
    const out = await exported();
    store.held.delete('src');
    store.refuse = { status: 403, code: 'photo_full' };
    expect(await storeTabFiles(tab, out.files, 'dest', scope)).toMatchObject({
      ok: false,
      error: expect.stringContaining('more than one tab can hold'),
    });
    store.refuse = { status: 500, code: 'x' };
    expect(await storeTabFiles(tab, out.files, 'dest', scope)).toMatchObject({ ok: false });
    // A server with no photo store takes the rest of the tab.
    store.refuse = { status: 503, code: 'photos_unavailable' };
    expect(await storeTabFiles(tab, out.files, 'dest', scope)).toEqual({ ok: true, missing: 4 });
  });

  it('needs no store for a tab with no photo or model pages, nor a scope to count', async () => {
    const plain = { id: 'x', name: 'X', elements: [] } as Tab;
    expect(await storeTabFiles(plain, undefined, 'dest', null)).toEqual({ ok: true, missing: 0 });
    expect(await storeTabFiles(tab, undefined, 'dest', null)).toEqual({ ok: true, missing: 4 });
    expect((await readTabFiles(tab, null)).missing).toBe(4);
  });
});

describe('mergeImportedTab', () => {
  it("clears the receiving tab's photos with its pages, and keeps them for a file with no pages", () => {
    const plain = { id: 'a', name: 'A', elements: [] } as Tab;
    const paged = { ...plain, pages: [{ id: 'p2', orientation: 'portrait' }] } as unknown as Tab;
    expect(mergeImportedTab(tab, paged).photos).toBeUndefined();
    expect(mergeImportedTab(tab, plain).photos).toEqual(tab.photos);
  });
});
