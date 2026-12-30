// Bulk Create's picture columns (docs/specs/007-editor/bulk-create.md "A run" 1): each distinct address downloaded and
// stored once, failures named and kept apart, Cancel honoured.
import { describe, expect, it, vi } from 'vitest';
import { isBulkPictureUrl, loadBulkPictures } from './bulk-pictures';

const png = () =>
  new Response(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }), {
    headers: { 'content-type': 'image/png' },
  });

describe('isBulkPictureUrl', () => {
  it('takes http and https addresses only', () => {
    expect(isBulkPictureUrl('https://x.test/a.png')).toBe(true);
    expect(isBulkPictureUrl(' http://x.test/a.png ')).toBe(true);
    expect(isBulkPictureUrl('javascript:alert(1)')).toBe(false);
    expect(isBulkPictureUrl('data:image/png;base64,AAA')).toBe(false);
    expect(isBulkPictureUrl('a.png')).toBe(false);
    expect(isBulkPictureUrl(`https://x.test/${'a'.repeat(2100)}`)).toBe(false);
  });
});

describe('loadBulkPictures', () => {
  it('downloads and stores each distinct address once, listing the rest as misses', async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.includes('bad') ? new Response('no', { status: 404 }) : png(),
    ) as unknown as typeof fetch;
    const store = vi.fn(async () => ({
      ok: true as const,
      imageId: 'img-1',
      width: 4,
      height: 3,
      kind: 'uploaded' as const,
    }));
    const progress: [number, number][] = [];
    const out = await loadBulkPictures(
      ['https://x.test/a.png', 'https://x.test/a.png ', '', 'https://x.test/bad.png', 'not a url'],
      store,
      { fetchImpl, onProgress: (d, t) => progress.push([d, t]) },
    );
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(store).toHaveBeenCalledTimes(1);
    expect(out.pictures.get('https://x.test/a.png')).toEqual({
      imageId: 'img-1',
      naturalWidth: 4,
      naturalHeight: 3,
    });
    expect([...out.failed].sort()).toEqual(['https://x.test/bad.png', 'not a url']);
    expect(progress.at(-1)).toEqual([3, 3]);
  });

  it('lists a picture the pipeline refuses, and starts nothing once cancelled', async () => {
    const store = vi.fn(async () => ({ ok: false as const, failure: 'gallery-full' as const }));
    const out = await loadBulkPictures(['https://x.test/a.png'], store, {
      fetchImpl: (async () => png()) as unknown as typeof fetch,
    });
    expect(out.failed.has('https://x.test/a.png')).toBe(true);
    const fetchImpl = vi.fn(async () => png()) as unknown as typeof fetch;
    await loadBulkPictures(['https://x.test/b.png'], store, { fetchImpl, cancelled: () => true });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
