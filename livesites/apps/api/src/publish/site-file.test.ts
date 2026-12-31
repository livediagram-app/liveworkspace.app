// GET /api/site-file (docs/specs/030-site/video-and-embeds.md "What the page carries of a file"): a file's name and
// picture only while its link is this site's at the view level, one answer for every way it can be gone, and a failure
// never mistaken for that.
import { IndexError } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import type { Env } from '../types';
import { handleSiteFile, STILL_CACHE, STILL_SVG_MAX } from './site-file';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const svg = (body = SVG) => new Response(body, { headers: { 'Content-Type': 'image/svg+xml' } });
const opens = (over: Record<string, unknown> = {}) => ({
  item: { app: 'liveplanner', id: 'p1', title: 'Launch Plan' },
  level: 'view',
  tabId: null,
  siteId: 'site-1',
  ...over,
});

function ask(
  path: string,
  {
    link = async () => opens(),
    previews = async () => svg(),
    env = {},
    method = 'GET',
  }: {
    link?: () => Promise<unknown>;
    previews?: (path: string) => Promise<Response>;
    env?: Partial<Env>;
    method?: string;
  } = {},
) {
  const url = `https://api.internal/api/site-file/${path}`;
  const asked = vi.fn(previews);
  const resolveShare = vi.fn(link);
  const [siteId, code, part] = new URL(url).pathname.split('/').slice(3);
  return {
    asked,
    resolveShare,
    res: handleSiteFile(
      new Request(url, { method }),
      env as Env,
      { siteId, code, part },
      {
        index: { resolveShare } as never,
        previews: asked,
      },
    ),
  };
}

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a file still shared', () => {
  it('gives its name and nothing else of it, kept nowhere', async () => {
    const { res, asked } = ask('site-1/CODE');
    const out = await res;
    expect(out.status).toBe(200);
    expect(out.headers.get('Cache-Control')).toBe('no-store');
    expect(await out.json()).toEqual({ name: 'Launch Plan' });
    expect(asked).not.toHaveBeenCalled();
  });

  it('gives its picture through the link, for half a minute', async () => {
    const { res, asked } = ask('site-1/CODE/still');
    const out = await res;
    expect(await out.text()).toBe(SVG);
    expect(out.headers.get('Cache-Control')).toBe(STILL_CACHE);
    expect(out.headers.get('Content-Type')).toMatch(/^image\/svg/);
    expect(asked).toHaveBeenCalledWith('/api/previews/share/CODE/image.svg', expect.any(Number));
  });

  it('sends the share card for a drawing too heavy for a page', async () => {
    const { res } = ask('site-1/CODE/still', {
      previews: async (path) =>
        path.endsWith('.png')
          ? new Response('PNG', { headers: { 'Content-Type': 'image/png' } })
          : svg('x'.repeat(STILL_SVG_MAX + 1)),
    });
    const out = await res;
    expect(out.headers.get('Content-Type')).toBe('image/png');
    expect(await out.text()).toBe('PNG');
  });

  it('is still the tab chosen when its link holds that tab, or every tab', async () => {
    for (const tabId of ['t1', null]) {
      const { res } = ask('site-1/CODE?tab=t1', { link: async () => opens({ tabId }) });
      expect(await (await res).json()).toEqual({ name: 'Launch Plan' });
    }
  });

  it('has no picture when nothing is drawn on it, and is not gone for that', async () => {
    const empty = { previews: async () => new Response(null, { status: 204 }) };
    const still = await ask('site-1/CODE/still', empty).res;
    expect([still.status, still.headers.get('Cache-Control')]).toEqual([404, 'no-store']);
    const held = { ...empty, link: async () => opens({ tabId: 't1' }) };
    expect(await (await ask('site-1/CODE?tab=t1', held).res).json()).toEqual({
      name: 'Launch Plan',
    });
  });
});

describe('a file that has gone', () => {
  const refused = (status: number, code: string) => async () => {
    throw new IndexError(status, code);
  };
  const ways: [string, () => Promise<unknown>, string?][] = [
    ['never made, stopped, deleted or archived', refused(404, 'not_found')],
    ['purged', refused(410, 'gone')],
    ['behind a password', refused(401, 'password_required')],
    ['behind a sign-in rule', refused(403, 'sign_in_required')],
    ['another site’s', async () => opens({ siteId: 'site-2' })],
    ['an ordinary link', async () => opens({ siteId: undefined })],
    ['an editing link', async () => opens({ level: 'edit' })],
    ['of an app with no embed', async () => opens({ item: { app: 'livehuddle', title: 'x' } })],
    ['held to another tab now', async () => opens({ tabId: 't2' }), '?tab=t1'],
  ];
  it.each(ways)('%s: one same answer, with no picture', async (_, link, query = '') => {
    const { res, asked } = ask(`site-1/CODE${query}`, { link });
    const out = await res;
    expect(out.status).toBe(200);
    expect(out.headers.get('Cache-Control')).toBe('no-store');
    expect(await out.text()).toBe('{"gone":true}');
    const still = await ask(`site-1/CODE/still${query}`, { link }).res;
    expect(still.status).toBe(404);
    expect(still.headers.get('Cache-Control')).toBe('no-store');
    expect(await still.text()).toBe('');
    expect(asked).not.toHaveBeenCalled();
  });

  it('says so of a tab deleted from inside it', async () => {
    const { res } = ask('site-1/CODE?tab=t1', {
      link: async () => opens({ tabId: 't1' }),
      previews: async () => new Response(null, { status: 404 }),
    });
    expect(await (await res).json()).toEqual({ gone: true });
  });

  it('gives the same for an address that names no link', async () => {
    const { res, resolveShare } = ask('site-1/bad%20code');
    expect(await (await res).text()).toBe('{"gone":true}');
    expect(resolveShare).not.toHaveBeenCalled();
    expect((await ask('site-1/CODE/other').res).status).toBe(404);
    expect((await ask('site-1/CODE', { method: 'POST' }).res).status).toBe(405);
  });
});

describe('when nobody can say', () => {
  it.each([
    ['the index failing', new IndexError(503, 'storage_unavailable')],
    ['the index holding a network', new IndexError(429, 'rate_limited')],
    ['the network', new TypeError('fetch failed')],
  ])('%s is not gone', async (_, error) => {
    const link = async () => {
      throw error;
    };
    const out = await ask('site-1/CODE', { link }).res;
    expect(out.status).toBe(503);
    expect(await out.text()).not.toContain('gone');
    expect((await ask('site-1/CODE/still', { link }).res).status).toBe(503);
  });

  it('nor is the previews service or the app failing', async () => {
    for (const previews of [
      async () => new Response(null, { status: 503 }),
      async () => {
        throw new TypeError('down');
      },
    ]) {
      const held = { previews, link: async () => opens({ tabId: 't1' }) };
      expect(await (await ask('site-1/CODE?tab=t1', held).res).json()).toEqual({
        name: 'Launch Plan',
      });
      expect((await ask('site-1/CODE/still', held).res).status).toBe(503);
    }
  });

  it('nor is a network past its limit, which asks nobody', async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const { res, resolveShare } = ask('site-1/CODE', { env: { WRITE_RATE_LIMITER: { limit } } });
    expect((await res).status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: expect.stringMatching(/^site-file:/) });
    expect(resolveShare).not.toHaveBeenCalled();
  });
});

it('is asked of the index as nobody, and answered before any sign-in', async () => {
  const calls: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | Request, init?: RequestInit) => {
      calls.push(new Request(input, init));
      return Response.json(opens());
    }),
  );
  const res = await worker.fetch(
    new Request('https://www.livesites.app/api/site-file/site-1/CODE', {
      headers: { 'CF-Connecting-IP': '203.0.113.9' },
    }),
    { INDEX_ORIGIN: 'https://index.test', INDEX_KEY: 'k' } as Env,
  );
  expect(await res.json()).toEqual({ name: 'Launch Plan' });
  const [call] = calls.filter((c) => c.url.startsWith('https://index.test'));
  expect(new URL(call!.url).pathname).toBe('/api/index/share/CODE');
  // A page's own dead links never count its visitor out at the index.
  expect([...call!.headers.values()].join(' ')).not.toContain('203.0.113.9');
});
