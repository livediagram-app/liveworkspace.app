// What a pasted link is (docs/specs/030-site/video-and-embeds.md "Which links work"): read only through the guarded
// fetches, so nothing private is ever asked, and never trusting what the page says of itself.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileHrefFrom, lookUpMedia, ourFileOf } from './lookup';

const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const resolve = async () => ['93.184.216.34'];
let asked: string[] = [];
const web = (answer: (url: string) => Response) => ({
  resolve,
  fetch: async (r: Request) => {
    asked.push(r.url);
    return answer(r.url);
  },
});
const page = (headers: Record<string, string> = {}) =>
  new Response('<html></html>', { headers: { 'content-type': 'text/html', ...headers } });

beforeEach(() => {
  asked = [];
  // The Workers runtime's reader, standing in with one title.
  vi.stubGlobal(
    'HTMLRewriter',
    class {
      private title: { element?: () => void; text?: (t: { text: string }) => void } = {};
      on(tag: string, h: never) {
        if (tag === 'title') this.title = h;
        return this;
      }
      transform(res: Response) {
        this.title.element?.();
        this.title.text?.({ text: 'Book a Table' });
        return res;
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('a video link', () => {
  it('takes its title and length from the provider', async () => {
    const out = await lookUpMedia(
      'https://vimeo.com/76979871',
      web(() =>
        Response.json({
          title: 'The Trailer',
          duration: 134,
          thumbnail_url: 'https://i.vimeocdn.com/x.jpg',
        }),
      ),
    );
    expect(out).toEqual({
      found: {
        kind: 'video',
        provider: 'vimeo',
        video: {
          url: 'https://vimeo.com/76979871',
          title: 'The Trailer',
          length: 134,
          poster: 'https://i.vimeocdn.com/x.jpg',
        },
      },
    });
    expect(asked).toEqual([
      'https://vimeo.com/api/oembed.json?format=json&url=https%3A%2F%2Fvimeo.com%2F76979871',
    ]);
  });

  it('says one has gone, and keeps one whose provider did not answer', async () => {
    expect(
      await lookUpMedia(
        YT,
        web(() => new Response(null, { status: 404 })),
      ),
    ).toMatchObject({
      found: { gone: true },
    });
    const quiet = await lookUpMedia(
      YT,
      web(() => new Response(null, { status: 500 })),
    );
    expect(quiet).toMatchObject({ found: { kind: 'video', video: { url: YT } } });
    expect(quiet).not.toHaveProperty('found.gone');
  });

  it('names a file by its file name and asks nothing', async () => {
    expect(
      await lookUpMedia(
        'https://cdn.example.com/the-tour.mp4',
        web(() => page()),
      ),
    ).toMatchObject({
      found: { provider: 'file', video: { title: 'the tour' } },
    });
    expect(asked).toEqual([]);
  });
});

describe('a website', () => {
  it('is one that may be framed, or one that refuses', async () => {
    const url = 'https://tablebell.example.com/book';
    expect(
      await lookUpMedia(
        url,
        web(() => page()),
      ),
    ).toEqual({
      found: {
        kind: 'website',
        page: { url, title: 'Book a Table' },
        domain: 'tablebell.example.com',
      },
    });
    const refusing: Record<string, string>[] = [
      { 'x-frame-options': 'SAMEORIGIN' },
      { 'content-security-policy': "default-src 'self'; frame-ancestors 'self'" },
      { 'content-security-policy': "frame-ancestors 'none'", 'x-frame-options': '' },
      { 'content-security-policy': 'frame-ancestors *, frame-ancestors https://a.example' },
    ];
    for (const headers of refusing)
      expect(
        await lookUpMedia(
          url,
          web(() => page(headers)),
        ),
      ).toMatchObject({ found: { refuses: true } });
    // Its policy lets every site in, whatever the older header says.
    expect(
      await lookUpMedia(
        url,
        web(() =>
          page({ 'content-security-policy': 'frame-ancestors *', 'x-frame-options': 'DENY' }),
        ),
      ),
    ).not.toHaveProperty('found.refuses');
  });

  it('reads the words of its head, not their references', async () => {
    vi.stubGlobal(
      'HTMLRewriter',
      class {
        private title: { element?: () => void; text?: (t: { text: string }) => void } = {};
        on(tag: string, h: never) {
          if (tag === 'title') this.title = h;
          return this;
        }
        transform(res: Response) {
          this.title.element?.();
          this.title.text?.({ text: 'The world&#39;s &quot;best&quot; &#x2014; &amp;lt; tables' });
          return res;
        }
      },
    );
    expect(
      await lookUpMedia(
        'https://tablebell.example.com/book',
        web(() => page()),
      ),
    ).toMatchObject({ found: { page: { title: 'The world\'s "best" \u2014 &lt; tables' } } });
  });

  it('is kept at the address it leads to, and refused when that is private or ours', async () => {
    const to = (location: string) =>
      web((u) =>
        u.startsWith('https://go.example.com')
          ? new Response(null, { status: 302, headers: { location } })
          : page(),
      );
    expect(
      await lookUpMedia('https://go.example.com/', to('https://www.tablebell.example.com/')),
    ).toMatchObject({
      found: { page: { url: 'https://www.tablebell.example.com/' } },
    });
    expect(
      await lookUpMedia('https://go.example.com/', to('http://169.254.169.254/latest')),
    ).toMatchObject({
      error: 'not_allowed',
    });
    expect(
      await lookUpMedia('https://go.example.com/', to('https://www.livesites.app/')),
    ).toMatchObject({
      error: 'not_allowed',
    });
  });

  it('refuses a private address, a script and another company’s name without a fetch or a frame', async () => {
    for (const bad of [
      'https://10.0.0.8/',
      'https://localhost/',
      'javascript:alert(1)',
      'tablebell',
    ])
      expect(
        await lookUpMedia(
          bad,
          web(() => page()),
        ),
        bad,
      ).toHaveProperty('error');
    expect(asked).toEqual([]);
    expect(
      await lookUpMedia(
        'https://paypal-login.example.com/',
        web(() => page()),
      ),
    ).toMatchObject({
      error: 'lookalike',
    });
  });

  it('says when nothing answered', async () => {
    const out = await lookUpMedia('https://tablebell.example.com/', {
      resolve,
      fetch: async () => {
        throw new Error('down');
      },
    });
    expect(out).toMatchObject({ error: 'unreachable' });
  });
});

describe('one of our own files', () => {
  it('is known by its share link or its address, in any environment', () => {
    expect(ourFileOf('https://www.liveplanner.app/project/shared?s=ABC123')).toEqual({
      app: 'liveplanner',
      code: 'ABC123',
    });
    expect(ourFileOf('https://www.livediagram.app/document/d-1')).toEqual({
      app: 'livediagram',
      itemId: 'd-1',
    });
    expect(ourFileOf('https://www.livediagram.app/document/d-1?s=ABC123')).toEqual({
      app: 'livediagram',
      code: 'ABC123',
    });
    expect(ourFileOf('https://www.liveplanner.app/pricing')).toBeNull();
    expect(ourFileOf('https://liveplanner.app.evil.example/project/shared?s=ABC123')).toBeNull();
  });

  it('gives a livehuddle Space a link card', async () => {
    const out = await lookUpMedia(
      'https://www.livehuddle.app/document/shared?s=ABC123',
      web(() => page()),
    );
    expect(out).toMatchObject({ found: { kind: 'card' } });
  });

  it('is framed read only, on its app’s own address here', () => {
    const at = fileHrefFrom('https://www.livesites.app')('liveplanner', 'SITECODE');
    expect(at.frame).toBe('https://www.liveplanner.app/embed?s=SITECODE&readonly=1');
    expect(at.open).toBe('https://www.liveplanner.app/project/shared?s=SITECODE');
    expect(fileHrefFrom('https://staging.livesites.app')('liveplanner', 'x').frame).toMatch(
      /^https:\/\/staging\.liveplanner\.app\//,
    );
  });
});
