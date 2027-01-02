// A file's own address: what it names, the one page each kind is served by, and what the Worker says with it.
import { describe, expect, it, vi } from 'vitest';
import worker from '../../worker/index';
import { fileIdOf, filePageFor, fileShareCodeOf } from './file-address';

describe('a file’s address', () => {
  it.each([
    ['/file/abc', 'abc', null, '/explorer/file'],
    ['/file/abc/', 'abc', null, '/explorer/file'],
    ['/file/share/xyz', null, 'xyz', '/file/share'],
    ['/file/share', null, null, null],
    ['/file', null, null, null],
    ['/file/abc/more', null, null, null],
    ['/file/share/xyz/more', null, null, null],
    ['/file/%E0%A4%A', null, null, null],
    ['/explorer/file', null, null, null],
    ['/', null, null, null],
  ])('%s', (path, id, code, page) => {
    expect(fileIdOf(path)).toBe(id);
    expect(fileShareCodeOf(path)).toBe(code);
    expect(filePageFor(path)).toBe(page);
  });
});

describe('the Worker on a file’s address', () => {
  const ask = async (path: string) => {
    const fetch = vi.fn(async (_: Request) => new Response('page', { headers: { etag: 'x' } }));
    const answer = await worker.fetch(new Request(`https://www.liveworkspace.app${path}`), {
      ASSETS: { fetch },
    });
    return { answer, asked: new URL(fetch.mock.calls[0]![0].url).pathname };
  };

  it('serves the one page, kept from search engines and from other sites', async () => {
    for (const [path, page] of [
      ['/file/abc', '/explorer/file'],
      ['/file/share/xyz', '/file/share'],
    ] as const) {
      const { answer, asked } = await ask(path);
      expect(asked).toBe(page);
      expect(answer.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(answer.headers.get('referrer-policy')).toBe('no-referrer');
      expect(answer.headers.get('etag')).toBe('x');
      expect(await answer.text()).toBe('page');
    }
  });

  it('leaves every other page as it was', async () => {
    const { answer } = await ask('/pricing');
    expect(answer.headers.get('x-robots-tag')).toBeNull();
  });
});
