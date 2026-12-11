import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ModelDownloadError, downloadModel } from './model-download';
import { MODEL_BYTES, MODEL_PARTS, MODELS_PATH, type ModelPart } from './model-files';

// liveworkspace/docs/specs/011-workbench/remove-background.md "The model": Cache Storage first, streamed fetches checked by hash.

const sha = async (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const bytesOf = (s: string) => new TextEncoder().encode(s);
const partOf = async (url: string, body: string): Promise<ModelPart> => ({
  url,
  bytes: bytesOf(body).length,
  sha256: await sha(bytesOf(body)),
});

function memoryCache(seed: Record<string, Uint8Array> = {}) {
  const store = new Map(Object.entries(seed));
  return {
    store,
    match: vi.fn(async (url: string) =>
      store.has(url) ? new Response(store.get(url) as Uint8Array<ArrayBuffer>) : undefined,
    ),
    put: vi.fn(async (url: string, res: Response) => {
      store.set(url, new Uint8Array(await res.arrayBuffer()));
    }),
    delete: vi.fn(async (url: string) => store.delete(url)),
  };
}

// A response streamed in two chunks.
const streamed = (body: string) =>
  new Response(
    new ReadableStream({
      start(c) {
        const b = bytesOf(body);
        c.enqueue(b.slice(0, 2));
        c.enqueue(b.slice(2));
        c.close();
      },
    }),
  );

describe('downloadModel', () => {
  it('fetches missing parts, reporting bytes, joins them and keeps them in the cache', async () => {
    const parts = [await partOf('a', 'hello'), await partOf('b', 'world!')];
    const cache = memoryCache();
    const onBytes = vi.fn();
    const fetch = vi.fn(async (url: string) => streamed(url === 'a' ? 'hello' : 'world!'));
    const out = await downloadModel(parts, {
      onBytes,
      fetch,
      openCache: async () => cache,
      sha256: sha,
    });
    expect(new TextDecoder().decode(out)).toBe('helloworld!');
    expect(onBytes).toHaveBeenCalledWith(2, 11);
    expect(onBytes).toHaveBeenLastCalledWith(11, 11);
    expect([...cache.store.keys()]).toEqual(['a', 'b']);
  });

  it('starts from the cache and fetches nothing it holds', async () => {
    const parts = [await partOf('a', 'hello')];
    const cache = memoryCache({ a: bytesOf('hello') });
    const fetch = vi.fn();
    const onBytes = vi.fn();
    await downloadModel(parts, { onBytes, fetch, openCache: async () => cache, sha256: sha });
    expect(fetch).not.toHaveBeenCalled();
    expect(onBytes).toHaveBeenCalledWith(5, 5);
  });

  it('drops a cached part that fails its hash and fetches it again', async () => {
    const parts = [await partOf('a', 'hello')];
    const cache = memoryCache({ a: bytesOf('jello') });
    const fetch = vi.fn(async () => streamed('hello'));
    await downloadModel(parts, {
      onBytes: () => {},
      fetch,
      openCache: async () => cache,
      sha256: sha,
    });
    expect(cache.delete).toHaveBeenCalledWith('a');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('fetches a garbled part once more, then gives up', async () => {
    const parts = [await partOf('a', 'hello')];
    const fetch = vi.fn(async () => streamed('jello'));
    await expect(
      downloadModel(parts, { onBytes: () => {}, fetch, openCache: async () => null, sha256: sha }),
    ).rejects.toBeInstanceOf(ModelDownloadError);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('refuses a part longer than promised, a failed answer and a network error', async () => {
    const parts = [await partOf('a', 'hi')];
    const deps = { onBytes: () => {}, openCache: async () => null, sha256: sha };
    await expect(
      downloadModel(parts, { ...deps, fetch: async () => streamed('hello') }),
    ).rejects.toBeInstanceOf(ModelDownloadError);
    await expect(
      downloadModel(parts, { ...deps, fetch: async () => new Response(null, { status: 404 }) }),
    ).rejects.toBeInstanceOf(ModelDownloadError);
    await expect(
      downloadModel(parts, { ...deps, fetch: () => Promise.reject(new TypeError('offline')) }),
    ).rejects.toBeInstanceOf(ModelDownloadError);
  });

  it('stops when the signal aborts', async () => {
    const parts = [await partOf('a', 'hello')];
    const controller = new AbortController();
    controller.abort(new DOMException('Cancelled', 'AbortError'));
    await expect(
      downloadModel(parts, {
        onBytes: () => {},
        signal: controller.signal,
        openCache: async () => null,
        sha256: sha,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('passes an abort during a fetch through as is', async () => {
    const parts = [await partOf('a', 'hello')];
    const controller = new AbortController();
    const fetch = vi.fn(async () => {
      controller.abort(new DOMException('Cancelled', 'AbortError'));
      throw new DOMException('Cancelled', 'AbortError');
    });
    await expect(
      downloadModel(parts, {
        onBytes: () => {},
        signal: controller.signal,
        fetch,
        openCache: async () => null,
        sha256: sha,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('the shipped model', () => {
  it('is one file on the media route, named by its own hash, as media-models.json says', () => {
    expect(MODEL_PARTS).toHaveLength(1);
    const [model] = MODEL_PARTS;
    expect(model!.url).toBe(`${MODELS_PATH}/isnet-general-use-w8-${model!.sha256}.onnx`);
    expect(model!.url.startsWith('/api/media/models/')).toBe(true);
    expect(model!.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(MODEL_BYTES).toBe(46_535_900);
  });
});
