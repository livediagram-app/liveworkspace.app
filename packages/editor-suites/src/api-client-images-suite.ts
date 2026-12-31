import { resetDisplayCacheForTests } from '@liveworkspace/workbench/lib/image-display';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubFetch, type ApiClientBindings } from './api-client-kit';

/** The picture calls of a product's api client. */
export function describeApiClientImages(
  { noun, client: { setTokenProvider }, setWorkbenchConfinement }: ApiClientBindings,
  images: NonNullable<ApiClientBindings['images']>,
): void {
  const {
    apiListImages,
    apiUploadImage,
    apiFetchImageBlobUrl,
    releaseImageBlobUrl,
    apiUnusedImages,
  } = images;

  describe('apiListImages (R2 degradation, docs/specs/009-elements/images.md)', () => {
    // A caller: a visitor with no identity asks for no gallery at all (images-list.test.ts).
    beforeEach(() => setTokenProvider(async () => 'jwt-token-abc'));
    afterEach(() => vi.unstubAllGlobals());

    it('returns null on 503 (R2 not provisioned) instead of throwing', async () => {
      stubFetch(503, {});
      expect(await apiListImages('o-503')).toBeNull();
    });

    it('returns the gallery on 200', async () => {
      stubFetch(200, { images: [{ id: 'img1' }] });
      expect(await apiListImages('o-ok')).toEqual([{ id: 'img1' }]);
    });
  });

  describe('apiUploadImage request shape (docs/specs/009-elements/images.md)', () => {
    afterEach(() => vi.unstubAllGlobals());

    const stubOk = () => {
      const spy = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ image: { id: 'img1' }, deduped: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      vi.stubGlobal('fetch', spy);
      return spy;
    };
    const file = (over: Record<string, unknown> = {}) => ({
      bytes: new ArrayBuffer(4),
      contentType: 'image/png',
      sha256: 'abc123',
      width: 10,
      height: 20,
      originalName: 'pic.png',
      ...over,
    });

    it('POSTs the bytes with the client-computed metadata headers', async () => {
      const spy = stubOk();
      const out = await apiUploadImage('owner', file());
      const [url, init] = spy.mock.calls[0] as [string, RequestInit];
      expect(String(url)).toMatch(/\/images$/);
      expect(init.method).toBe('POST');
      expect(init.body).toBeInstanceOf(ArrayBuffer);
      const h = init.headers as Headers;
      expect(h.get('Content-Type')).toBe('image/png');
      expect(h.get('Content-Length')).toBe('4');
      expect(h.get('X-Image-Sha256')).toBe('abc123');
      expect(h.get('X-Image-Width')).toBe('10');
      expect(h.get('X-Image-Height')).toBe('20');
      expect(h.get('X-Image-Original-Name')).toBe('pic.png');
      expect(out).toEqual({ image: { id: 'img1' }, deduped: false });
    });

    it('percent-encodes a name a header cannot hold (a macOS screenshot, a non-Latin name)', async () => {
      const spy = stubOk();
      const name = 'Screenshot at 9.41.02\u202fAM 図.png';
      await expect(apiUploadImage('owner', file({ originalName: name }))).resolves.toBeDefined();
      const h = (spy.mock.calls[0]![1] as RequestInit).headers as Headers;
      expect(decodeURIComponent(h.get('X-Image-Original-Name')!)).toBe(name);
    });

    it('omits X-Image-Original-Name when no original name is given', async () => {
      const spy = stubOk();
      await apiUploadImage('owner', file({ originalName: undefined }));
      const h = (spy.mock.calls[0]![1] as RequestInit).headers as Headers;
      expect(h.get('X-Image-Original-Name')).toBeNull();
    });
  });

  describe('apiFetchImageBlobUrl request shape (docs/specs/009-elements/images.md + docs/specs/013-workspace/share-password.md)', () => {
    afterEach(() => vi.unstubAllGlobals());

    // Inspect the request the function builds (and confirm the null-on-error
    // contract) without reaching URL.createObjectURL: a non-ok response
    // returns null but the fetch was still issued with the built URL/headers.
    const stub404 = () => {
      const spy = vi.fn().mockResolvedValue(new Response('', { status: 404 }));
      vi.stubGlobal('fetch', spy);
      return spy;
    };

    it('adds the item query param + share code, returns null on a non-ok read', async () => {
      const spy = stub404();
      const out = await apiFetchImageBlobUrl('owner', 'img 1', {
        [`${noun}Id`]: 'd1',
        shareCode: 'CODE2345',
      });
      expect(out).toBeNull();
      const [url, init] = spy.mock.calls[0] as [string, RequestInit];
      expect(String(url)).toMatch(/\/images\/img%201\?d=d1$/); // imageId encoded
      expect((init.headers as Headers).get('X-Share-Code')).toBe('CODE2345');
    });

    it('hands every view of the same picture one shared URL, fetched once', async () => {
      resetDisplayCacheForTests();
      const spy = vi.fn().mockImplementation(async () => new Response('png', { status: 200 }));
      vi.stubGlobal('fetch', spy);
      const made = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:shared');
      const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      try {
        const a = await apiFetchImageBlobUrl('owner', 'img-shared', { [`${noun}Id`]: 'd1' });
        const b = await apiFetchImageBlobUrl('owner', 'img-shared', { [`${noun}Id`]: 'd1' });
        expect([a, b]).toEqual(['blob:shared', 'blob:shared']);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(made).toHaveBeenCalledTimes(1);
        releaseImageBlobUrl(a!);
        expect(revoke).not.toHaveBeenCalled();
        releaseImageBlobUrl(b!);
        expect(revoke).toHaveBeenCalledWith('blob:shared');
      } finally {
        made.mockRestore();
        revoke.mockRestore();
      }
    });

    it('omits the query string when no item id is given', async () => {
      const spy = stub404();
      await apiFetchImageBlobUrl('owner', 'img1');
      expect(String(spy.mock.calls[0]![0])).toMatch(/\/images\/img1$/);
    });

    // Under a workbench session the api reads an image only by its document path
    // (docs/specs/013-workspace/blueprints/workbench-embeds.md "Route effects under a session").
    if (setWorkbenchConfinement)
      it("always names the session's document under a workbench session", async () => {
        const spy = stub404();
        setWorkbenchConfinement({ scope: noun, [`${noun}Id`]: 'doc-wb', ownerId: 'owner' });
        try {
          await apiFetchImageBlobUrl('owner', 'img1');
          await apiFetchImageBlobUrl('owner', 'img1', { [`${noun}Id`]: 'other' });
        } finally {
          setWorkbenchConfinement(null);
        }
        expect(String(spy.mock.calls[0]![0])).toMatch(/\/images\/img1\?d=doc-wb$/);
        expect(String(spy.mock.calls[1]![0])).toMatch(/\/images\/img1\?d=doc-wb$/);
      });
  });

  // docs/specs/009-elements/images.md "Deleting an unused picture".
  if (apiUnusedImages)
    describe('apiUnusedImages', () => {
      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it('asks once for the whole delete, and answers the unused ids', async () => {
        const fetchSpy = vi.fn().mockResolvedValue(Response.json({ unused: ['a', 7] }));
        vi.stubGlobal('fetch', fetchSpy);
        await expect(apiUnusedImages('owner', 'd1', ['a', 'b'])).resolves.toEqual(['a']);
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(String(fetchSpy.mock.calls[0]![0])).toContain('/images/unused?d=d1&ids=a%2Cb');
      });

      it('answers nothing for a refusal, a malformed body or no network', async () => {
        stubFetch(503, { error: 'images_unavailable' });
        await expect(apiUnusedImages('owner', 'd1', ['a'])).resolves.toEqual([]);
        stubFetch(200, { unused: 'a' });
        await expect(apiUnusedImages('owner', 'd1', ['a'])).resolves.toEqual([]);
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
        await expect(apiUnusedImages('owner', 'd1', ['a'])).resolves.toEqual([]);
      });
    });
}
