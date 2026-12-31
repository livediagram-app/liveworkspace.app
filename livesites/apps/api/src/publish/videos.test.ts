// A site's background videos at publish (docs/specs/040-publishing/publishing.md "Videos").
import { describe, expect, it } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';
import { ensurePublishSchema } from './publish-schema';
import { memoryBucket, pngHeader } from './testing';
import { fetchWebPicture } from './pictures';
import { ensureVideos, fetchWebVideo, sniffVideoType } from './videos';

const publicResolve = async () => ['93.184.216.34'];

const mp4 = () => {
  const b = new Uint8Array(64);
  b.set([0, 0, 0, 24], 0);
  b.set(
    [...'ftypisom'].map((c) => c.charCodeAt(0)),
    4,
  );
  return b;
};
const webm = () => new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]);

describe('web pictures', () => {
  it('never asks for AVIF, which a CDN would then send and nothing could keep', async () => {
    let accept = '';
    await fetchWebPicture('https://a.example/still', {
      resolve: publicResolve,
      fetch: async (request) => {
        accept = request.headers.get('Accept') ?? '';
        return new Response(pngHeader(4, 4));
      },
    });
    expect(accept).toContain('image/jpeg');
    expect(accept).not.toContain('avif');
  });
});

describe('background videos', () => {
  it('knows an MP4 and a WebM by their first bytes, and nothing else', () => {
    expect(sniffVideoType(mp4())).toBe('video/mp4');
    expect(sniffVideoType(webm())).toBe('video/webm');
    expect(sniffVideoType(pngHeader(10, 10))).toBeNull();
    expect(sniffVideoType(new TextEncoder().encode('<html>'))).toBeNull();
  });

  it('stores each once in the site media, remembers it, and leaves out what is not a video', async () => {
    const { env } = sqliteD1();
    await ensurePublishSchema(env.SITE_DB);
    const { bucket, objects } = memoryBucket();
    const calls: string[] = [];
    const web = async (url: string) => {
      calls.push(url);
      return url.endsWith('.mp4') ? mp4() : url.endsWith('.png') ? pngHeader(4, 4) : null;
    };
    const urls = [
      'https://a.example/loop.mp4',
      'https://a.example/still.png',
      'https://a.example/gone.webm',
    ];
    const first = await ensureVideos(env.SITE_DB, bucket, 'site-1', urls, web);
    expect(Object.keys(first.videos)).toEqual(['https://a.example/loop.mp4']);
    expect(first.videos['https://a.example/loop.mp4']).toMatchObject({
      contentType: 'video/mp4',
      bytes: 64,
    });
    expect(first.failed).toEqual(['https://a.example/still.png', 'https://a.example/gone.webm']);
    const sha = first.videos['https://a.example/loop.mp4']!.sha;
    expect(objects.has(`sites/site-1/media/${sha}`)).toBe(true);
    calls.length = 0;
    const again = await ensureVideos(
      env.SITE_DB,
      bucket,
      'site-1',
      ['https://a.example/loop.mp4'],
      web,
    );
    expect(again.videos['https://a.example/loop.mp4']?.sha).toBe(sha);
    expect(calls).toEqual([]);
  });

  it('fetches only https, and refuses one past the cap', async () => {
    expect(await fetchWebVideo('http://a.example/loop.mp4')).toBeNull();
    const big = async () =>
      new Response(null, {
        headers: { 'content-length': String(26 * 1024 * 1024) },
      });
    expect(
      await fetchWebVideo('https://a.example/loop.mp4', { fetch: big, resolve: publicResolve }),
    ).toBeNull();
    const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0]);
    const ok = async () => new Response(mp4);
    expect(
      await fetchWebVideo('https://a.example/loop.mp4', { fetch: ok, resolve: publicResolve }),
    ).toEqual(mp4);
  });

  it('never reads a private address, or follows a redirect to one (SSRF)', async () => {
    const calls: string[] = [];
    const ok = async (r: Request) => {
      calls.push(r.url);
      return new Response(new Uint8Array([1, 2, 3]));
    };
    for (const url of ['https://127.0.0.1/x.mp4', 'https://[::1]/x.mp4', 'https://10.0.0.2/x.mp4'])
      expect(await fetchWebVideo(url, { fetch: ok, resolve: publicResolve })).toBeNull();
    expect(
      await fetchWebVideo('https://inside.example/x.mp4', {
        fetch: ok,
        resolve: async () => ['192.168.1.1'],
      }),
    ).toBeNull();
    expect(calls).toEqual([]);
    const hop = async (r: Request) => {
      calls.push(r.url);
      return new Response(null, {
        status: 302,
        headers: { Location: 'https://169.254.169.254/x' },
      });
    };
    expect(
      await fetchWebPicture('https://a.example/p.png', { fetch: hop, resolve: publicResolve }),
    ).toBeNull();
    expect(calls).toEqual(['https://a.example/p.png']);
  });
});
