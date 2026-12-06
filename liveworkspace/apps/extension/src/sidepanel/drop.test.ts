import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';
import { base64Of, carriesSomething, hasContent, payloadOf, readDrop, readImage } from './drop';
import { canFrame, forgetFraming, headersAllowFraming } from './frame';

const drag = (data: Record<string, string>, files: File[] = []) => ({
  getData: (t: string) => data[t] ?? '',
  files: files as unknown as FileList,
});

describe('readDrop and payloadOf', () => {
  it('reads words, a link and a picture off a drag', () => {
    expect(readDrop(drag({ 'text/plain': ' Payment failed ' }))).toEqual({
      text: 'Payment failed',
      link: null,
      imageUrl: null,
      file: null,
    });
    expect(
      readDrop(
        drag({
          'text/uri-list': '# comment\nhttps://a.example/x',
          'text/plain': 'https://a.example/x',
        }),
      ),
    ).toEqual({
      text: null,
      link: 'https://a.example/x',
      imageUrl: null,
      file: null,
    });
    expect(
      readDrop(
        drag({
          'text/html':
            '<a href="/p"><img alt="Chart" src="https://cdn.example/c.png?a=1&amp;b=2"></a>',
          'text/uri-list': 'https://cdn.example/c.png?a=1&b=2',
        }),
      ),
    ).toEqual({
      text: null,
      link: null,
      imageUrl: 'https://cdn.example/c.png?a=1&b=2',
      file: null,
    });
    expect(readDrop(drag({ 'text/html': '<img src="javascript:alert(1)">' })).imageUrl).toBeNull();
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    expect(
      readDrop(drag({}, [new File(['x'], 'a.svg', { type: 'image/svg+xml' }), file])).file,
    ).toBe(file);
    expect(hasContent(readDrop(drag({})))).toBe(false);
    expect(carriesSomething(['Files'])).toBe(true);
    expect(carriesSomething(['application/x-moz'])).toBe(false);
  });

  it('carries the page’s title and link, else the dragged link’s', () => {
    const page = { title: 'Checkout', url: 'https://acme.example/c' };
    expect(
      payloadOf({ text: 'Words', link: 'https://b.example', imageUrl: null, file: null }, page),
    ).toEqual({
      title: 'Checkout',
      url: 'https://acme.example/c',
      quote: 'Words',
      note: 'https://b.example',
      image: null,
    });
    expect(
      payloadOf({ text: null, link: 'https://b.example/x', imageUrl: null, file: null }, null),
    ).toMatchObject({ title: 'b.example', url: 'https://b.example/x', note: null });
    expect(
      payloadOf(
        { text: null, link: null, imageUrl: 'https://cdn.example/c.png', file: null },
        page,
      ),
    ).toMatchObject({ note: 'https://cdn.example/c.png' });
    expect(payloadOf({ text: 'x', link: null, imageUrl: null, file: null }, null)).toMatchObject({
      title: 'A web page',
      url: '',
    });
  });

  it('reads a picture it may fetch, and none it can’t', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 40, height: 20, close: vi.fn() })),
    );
    const ok = vi.fn(
      async () =>
        new Response(new Uint8Array([137, 80, 78, 71]), {
          headers: { 'Content-Type': 'image/png' },
        }),
    );
    expect(
      await readImage(
        { text: null, link: null, imageUrl: 'https://cdn.example/c.png', file: null },
        ok,
      ),
    ).toEqual({
      dataUrl: `data:image/png;base64,${base64Of(new Uint8Array([137, 80, 78, 71]))}`,
      width: 40,
      height: 20,
    });
    const refused = vi.fn(async () => {
      throw new TypeError('CORS');
    });
    expect(
      await readImage(
        { text: null, link: null, imageUrl: 'https://cdn.example/c.png', file: null },
        refused,
      ),
    ).toBeNull();
    const svg = vi.fn(
      async () => new Response('<svg/>', { headers: { 'Content-Type': 'image/svg+xml' } }),
    );
    expect(
      await readImage(
        { text: null, link: null, imageUrl: 'https://cdn.example/c.svg', file: null },
        svg,
      ),
    ).toBeNull();
    vi.unstubAllGlobals();
  });

  it('writes base64 in chunks', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256);
    expect(atob(base64Of(bytes)).length).toBe(70_000);
  });
});

describe('framing', () => {
  beforeEach(() => {
    resetChrome();
    forgetFraming();
  });

  it('reads the app page’s headers', () => {
    const self = 'chrome-extension://abc';
    expect(headersAllowFraming(new Headers(), self)).toBe(true);
    expect(headersAllowFraming(new Headers({ 'X-Frame-Options': 'DENY' }), self)).toBe(false);
    // Our own sites' X-Frame-Options is lifted for the extension's frames (background/frames.ts).
    expect(headersAllowFraming(new Headers({ 'X-Frame-Options': 'DENY' }), self, true)).toBe(true);
    expect(
      headersAllowFraming(
        new Headers({
          'Content-Security-Policy':
            "require-trusted-types-for 'script'; frame-ancestors 'self' https://www.liveworkspace.app",
        }),
        self,
      ),
    ).toBe(false);
    expect(
      headersAllowFraming(
        new Headers({ 'Content-Security-Policy': "frame-ancestors 'self' chrome-extension://abc" }),
        self,
      ),
    ).toBe(true);
    expect(
      headersAllowFraming(
        new Headers({ 'Content-Security-Policy': "frame-ancestors 'none'" }),
        self,
      ),
    ).toBe(false);
    expect(
      headersAllowFraming(new Headers({ 'Content-Security-Policy': "script-src 'self'" }), self),
    ).toBe(true);
  });

  it('asks once per app origin, and a failure reads as no frame', async () => {
    const doFetch = vi.fn(
      async () =>
        new Response('', { headers: { 'Content-Security-Policy': "frame-ancestors 'none'" } }),
    );
    expect(await canFrame('https://www.liveplanner.app/project/a', doFetch)).toBe(false);
    expect(await canFrame('https://www.liveplanner.app/project/b', doFetch)).toBe(false);
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(
      await canFrame(
        'https://www.livediagram.app/d/a',
        vi.fn(async () => new Response('')),
      ),
    ).toBe(true);
    expect(
      await canFrame(
        'https://www.livedesign.app/x',
        vi.fn(async () => Promise.reject(new Error('offline'))),
      ),
    ).toBe(false);
    expect(await canFrame('not a url')).toBe(false);
  });
});
