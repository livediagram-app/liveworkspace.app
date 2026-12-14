// Picture URLs in an agent's Markdown fetched into the gallery first (liveknowledge/docs/specs/024-agents/
// knowledgebase-for-agents.md "Pictures in a page's Markdown").
import { describe, expect, it } from 'vitest';
import { VerbRefusal } from '../define';
import { fakeApi } from '../testing/product';
import { PICTURE_URLS_MAX, withPictureUrlsUploaded } from './picture-urls';

const WORDS = { list: 'list_images', remove: 'delete_image' };
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
// The first bytes of a 64 by 48 PNG: what the sniff and the size reader read.
const PNG = new Uint8Array([
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  ...be32(13),
  0x49,
  0x48,
  0x44,
  0x52,
  ...be32(64),
  ...be32(48),
  8,
  6,
  0,
  0,
  0,
]);

// A gallery that answers each upload with a new id, counting them.
function gallery() {
  let n = 0;
  const api = fakeApi({
    '/images': () =>
      Response.json({
        image: {
          id: `img-${++n}`,
          contentType: 'image/png',
          byteSize: PNG.byteLength,
          width: 64,
          height: 48,
          createdAt: 1,
        },
        deduped: false,
      }),
  });
  return { api, uploads: () => n };
}

const resolve = async () => ['93.184.216.34'];
const serving = (answer: (url: string) => Response) => ({
  resolve,
  fetch: async (request: Request) => answer(request.url),
});

async function refusalOf(run: () => unknown): Promise<VerbRefusal> {
  try {
    await run();
  } catch (err) {
    if (err instanceof VerbRefusal) return err;
    throw err;
  }
  throw new Error('no refusal');
}

describe('withPictureUrlsUploaded', () => {
  it('uploads each URL once and writes its gallery id in its place, code and ids left alone', async () => {
    const { api, uploads } = gallery();
    const fetched: string[] = [];
    const md = [
      '![Welcome](https://example.com/welcome.png)',
      'Again ![Welcome](https://example.com/welcome.png) and ![Reset](https://example.com/reset.png)',
      '```',
      '![code](https://example.com/code.png)',
      '```',
      '![kept](3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b) ![plain](http://example.com/p.png)',
    ].join('\n');
    const out = await withPictureUrlsUploaded(api, md, {
      source: 'mcp',
      words: WORDS,
      fetch: serving((url) => {
        fetched.push(url);
        return new Response(PNG);
      }),
    });
    expect(fetched).toEqual(['https://example.com/welcome.png', 'https://example.com/reset.png']);
    expect(uploads()).toBe(2);
    expect(out).toBe(
      [
        '![Welcome](img-1)',
        'Again ![Welcome](img-1) and ![Reset](img-2)',
        '```',
        '![code](https://example.com/code.png)',
        '```',
        '![kept](3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b) ![plain](http://example.com/p.png)',
      ].join('\n'),
    );
  });

  it('leaves Markdown with no picture URL as it is, fetching nothing', async () => {
    const { api, uploads } = gallery();
    for (const md of ['Plain words', '![x](3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b)'])
      expect(await withPictureUrlsUploaded(api, md, { source: 'cli', words: WORDS })).toBe(md);
    expect(uploads()).toBe(0);
  });

  it('refuses a private address, naming the URL, before any upload', async () => {
    const { api, uploads } = gallery();
    const refusal = await refusalOf(() =>
      withPictureUrlsUploaded(api, '![x](https://169.254.169.254/latest.png)', {
        source: 'mcp',
        words: WORDS,
        fetch: { resolve },
      }),
    );
    expect(refusal.code).toBe('url_private_address');
    expect(refusal.message).toContain('https://169.254.169.254/latest.png');
    expect(uploads()).toBe(0);
  });

  it('refuses what is not a picture, naming the URL it came from', async () => {
    const { api } = gallery();
    const refusal = await refusalOf(() =>
      withPictureUrlsUploaded(api, '![x](https://example.com/page.html)', {
        source: 'mcp',
        words: WORDS,
        fetch: serving(() => new Response('<html></html>')),
      }),
    );
    expect(refusal.code).toBe('unsupported_type');
    expect(refusal.message).toContain('"https://example.com/page.html"');
  });

  it('passes on a failure that is no refusal', async () => {
    const api = fakeApi({ '/images': () => new Response('down', { status: 500 }) });
    const failed = await withPictureUrlsUploaded(api, '![x](https://example.com/a.png)', {
      source: 'mcp',
      words: WORDS,
      fetch: serving(() => new Response(PNG)),
    }).catch((err: unknown) => err);
    expect(failed).toBeInstanceOf(Error);
    expect(failed).not.toBeInstanceOf(VerbRefusal);
  });

  it('fetches at most a bounded number of URLs a call', async () => {
    const { api } = gallery();
    const md = Array.from(
      { length: PICTURE_URLS_MAX + 1 },
      (_, i) => `![p](https://example.com/${i}.png)`,
    ).join('\n\n');
    expect(
      (await refusalOf(() => withPictureUrlsUploaded(api, md, { source: 'mcp', words: WORDS })))
        .code,
    ).toBe('too_many_picture_urls');
  });
});
