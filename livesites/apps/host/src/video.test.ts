// A background video from the site's media (docs/specs/040-publishing/hosting.md "Videos", "Headers").
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './headers';
import { serveMedia } from './media';
import { byteRange } from './video';

const SHA = 'e'.repeat(64);
const BYTES = new Uint8Array(Array.from({ length: 100 }, (_, i) => i));

/** A bucket holding one video, reading the byte ranges R2 reads. */
function videoBucket(): R2Bucket {
  const object = (range?: { offset: number; length: number }) => {
    const bytes = range ? BYTES.slice(range.offset, range.offset + range.length) : BYTES;
    return {
      size: BYTES.byteLength,
      httpMetadata: { contentType: 'video/mp4' },
      customMetadata: {},
      get body() {
        return new Response(bytes).body!;
      },
    };
  };
  return {
    head: async (key: string) => (key === `sites/s1/media/${SHA}` ? object() : null),
    get: async (key: string, opts?: { range?: { offset: number; length: number } }) =>
      key === `sites/s1/media/${SHA}` ? object(opts?.range) : null,
  } as unknown as R2Bucket;
}

const ask = (headers: Record<string, string> = {}, width: number | null = null, method = 'GET') =>
  serveMedia(
    new Request(`https://x.test/_media/${SHA}`, { method, headers }),
    videoBucket(),
    undefined,
    's1',
    SHA,
    width,
    new Headers({ 'X-Content-Type-Options': 'nosniff' }),
    () => {},
  );

describe('a background video', () => {
  it('reads the one range a browser asks for', () => {
    expect(byteRange(null, 100)).toBeNull();
    expect(byteRange('bytes=0-', 100)).toEqual({ offset: 0, length: 100 });
    expect(byteRange('bytes=10-19', 100)).toEqual({ offset: 10, length: 10 });
    expect(byteRange('bytes=90-500', 100)).toEqual({ offset: 90, length: 10 });
    expect(byteRange('bytes=-30', 100)).toEqual({ offset: 70, length: 30 });
    expect(byteRange('bytes=100-', 100)).toBe('bad');
    expect(byteRange('bytes=5-2', 100)).toBe('bad');
    expect(byteRange('bytes=0-1,4-5', 100)).toBe('bad');
    expect(byteRange('items=0-1', 100)).toBe('bad');
  });

  it('answers whole, with its type, immutable, saying it takes ranges', async () => {
    const res = (await ask())!;
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res.headers.get('Cache-Control')).toContain('immutable');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(BYTES);
  });

  it('answers a range with 206 and that part, and one it cannot serve with 416', async () => {
    const part = (await ask({ range: 'bytes=10-19' }))!;
    expect(part.status).toBe(206);
    expect(part.headers.get('Content-Range')).toBe('bytes 10-19/100');
    expect(part.headers.get('Content-Length')).toBe('10');
    expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
    ]);
    const bad = (await ask({ range: 'bytes=200-' }))!;
    expect(bad.status).toBe(416);
    expect(bad.headers.get('Content-Range')).toBe('bytes */100');
  });

  it('is never resized, and HEAD answers with no body', async () => {
    expect(await ask({}, 768)).toBeNull();
    const head = (await ask({}, null, 'HEAD'))!;
    expect(head.status).toBe(200);
    expect(head.headers.get('Content-Length')).toBe('100');
    expect(head.body).toBeNull();
  });

  it("lets a page play only the site's own media", () => {
    expect(contentSecurityPolicy()).toContain("media-src 'self'");
  });
});
