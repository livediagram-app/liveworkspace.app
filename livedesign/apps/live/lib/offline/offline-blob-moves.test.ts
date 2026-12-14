import { beforeEach, describe, expect, it, vi } from 'vitest';

// docs/specs/031-photo/photo-store.md "Offline Mode designs": a conversion moves every blob the tabs name, or
// refuses.

vi.mock('@livedesign/photo-engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@livedesign/photo-engine')>()),
  photoBlobIdsOf: (tab: { photos?: string[] }) => new Set(tab.photos ?? []),
}));
vi.mock('@livedesign/model-engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@livedesign/model-engine')>()),
  modelBlobIdsOf: (tab: { models?: string[] }) => new Set(tab.models ?? []),
}));
vi.mock('../photo-editor/blob-client', () => ({
  cloudFetchBlob: vi.fn(async (_s: unknown, _tab: string, id: string) =>
    id === 'gone' ? null : new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
  ),
  cloudUploadBlobs: vi.fn(async () => {}),
}));
vi.mock('../photo-editor/offline-blobs', () => ({
  offlineBlobsFor: vi.fn(async (ids: string[]) =>
    ids
      .filter((id) => id !== 'never-here')
      .map((id) => ({ id, type: 'image/png', bytes: new Uint8Array([1]) })),
  ),
}));

const client = await import('../photo-editor/blob-client');
const { downloadTabBlobs, uploadTabBlobs, PhotoBlobMoveError } =
  await import('./offline-blob-moves');

const scope = { ownerId: 'o', designId: 'd1', shareCode: null };

beforeEach(() => vi.clearAllMocks());

describe('downloadTabBlobs (Take Offline)', () => {
  it('reads every photo and model blob once, from the tab that names it', async () => {
    const got = await downloadTabBlobs(scope, [
      { id: 't1', photos: ['a', 'b'], models: ['m'] },
      { id: 't2', photos: ['a'] },
    ] as never);
    expect(got.map((e) => [e.id, e.type, e.bytes.length])).toEqual([
      ['a', 'image/png', 3],
      ['b', 'image/png', 3],
      ['m', 'image/png', 3],
    ]);
    expect(vi.mocked(client.cloudFetchBlob).mock.calls.map((c) => [c[1], c[2]])).toEqual([
      ['t1', 'a'],
      ['t1', 'b'],
      ['t1', 'm'],
    ]);
  });

  it('refuses when the server has lost one', async () => {
    await expect(
      downloadTabBlobs(scope, [{ id: 't1', photos: ['a', 'gone'] }] as never),
    ).rejects.toBeInstanceOf(PhotoBlobMoveError);
  });

  it('refuses when a read fails', async () => {
    vi.mocked(client.cloudFetchBlob).mockRejectedValueOnce(new Error('network'));
    await expect(
      downloadTabBlobs(scope, [{ id: 't1', photos: ['a'] }] as never),
    ).rejects.toBeInstanceOf(PhotoBlobMoveError);
  });
});

describe('uploadTabBlobs (Sync Design)', () => {
  it('stores each tab’s blobs on that tab of the cloud copy, bypassing the offline dispatch', async () => {
    await uploadTabBlobs('o', 'd1', [
      { id: 't1', photos: ['a'], models: ['m'] },
      { id: 't2' },
    ] as never);
    const sent = vi.mocked(client.cloudUploadBlobs).mock.calls;
    expect(sent).toHaveLength(1);
    expect(sent[0]![0]).toEqual({ ownerId: 'o', designId: 'd1', shareCode: null });
    expect(sent[0]![1]).toBe('t1');
    expect(sent[0]![2].map((e) => e.id)).toEqual(['a', 'm']);
  });

  it('sends what this browser holds when an old record names a blob it never had', async () => {
    await uploadTabBlobs('o', 'd1', [{ id: 't1', photos: ['a', 'never-here'] }] as never);
    expect(vi.mocked(client.cloudUploadBlobs).mock.calls[0]![2].map((e) => e.id)).toEqual(['a']);
  });

  it('fails when a batch is refused', async () => {
    vi.mocked(client.cloudUploadBlobs).mockRejectedValueOnce(new Error('403 photo_full'));
    await expect(
      uploadTabBlobs('o', 'd1', [{ id: 't1', photos: ['a'] }] as never),
    ).rejects.toBeInstanceOf(PhotoBlobMoveError);
  });
});
