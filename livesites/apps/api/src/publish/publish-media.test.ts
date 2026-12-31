// A whole publish of a site with videos and embeds (docs/specs/030-site/video-and-embeds.md "What a published page may
// load", "At a publish"): each page names only the frames it uses, the site's record names their sum, a roll back brings
// its build's own back, and a link that isn't the site's own stops everything before anything is uploaded.
import { describe, expect, it, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import type { NodeProps, Site } from '@livesites/design/site';
import { sqliteD1 } from '../test-sqlite-d1';
import { publishSite, rollBack, type PublishContext } from './publish-service';
import { fontsFetch, memoryBucket, pngHeader, testRegistry } from './testing';

const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const POSTER = 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg';
const PLAN: NodeProps = {
  media: 'embed',
  embed: { kind: 'file', app: 'liveplanner', itemId: 'plan-1', code: 'SITELINK', title: 'Launch' },
};
const FILM: NodeProps = { media: 'video', video: { url: VIDEO, title: 'The Tour' } };

function withMedia(byRoute: Record<string, NodeProps>): Site {
  const site = bakerySite();
  for (const [route, props] of Object.entries(byRoute)) {
    const page = site.pages.find((p) => p.route === route)!;
    const section = site.sections.find((s) => s.pageId === page.id)!;
    (section.root.children ??= []).push({ id: `m-${page.id}`, type: 'image', props });
  }
  return site;
}

function setUp(site: Site, link: Record<string, unknown> = {}) {
  let t = 1_800_000_000_000;
  const { env, sql } = sqliteD1();
  sql.exec(
    `INSERT INTO site (id, saved_at, created_at, name, owner_id) VALUES ('site-1', 1, 1, 'Bakery', 'user_o')`,
  );
  const write = (s: Site) => {
    sql.exec('DELETE FROM site_tabs; DELETE FROM tabs');
    sql
      .prepare('INSERT INTO tabs (id, name, data, updated_at) VALUES (?, ?, ?, 1)')
      .run('t1', 'Site', JSON.stringify({ id: 't1', name: 'Site', elements: [], site: s }));
    sql.exec(
      `INSERT INTO site_tabs (site_id, tab_id, order_index, added_at) VALUES ('site-1', 't1', 0, 1)`,
    );
  };
  write(site);
  const { bucket, objects } = memoryBucket();
  const registry = testRegistry(() => t);
  const fonts = fontsFetch();
  const asked: string[] = [];
  const pc = {
    db: env.SITE_DB,
    bucket,
    registry: registry.api,
    siteId: 'site-1',
    sitesDomain: 'livesites.app',
    appOrigin: 'https://www.livesites.app',
    owner: 'user_o',
    pro: null,
    now: () => t,
    fetch: (async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      asked.push(url);
      if (url.startsWith('https://www.youtube.com/oembed'))
        return Response.json({ title: 'The Tour', thumbnail_url: POSTER });
      if (url.startsWith('https://i.ytimg.com/'))
        return new Response(pngHeader(480, 360), {
          headers: { 'content-type': 'image/png' },
        });
      return fonts.fetch(input);
    }) as typeof fetch,
    pictures: {
      media: async () => ({ owner: 'user_o', bytes: pngHeader(900, 900) }),
      owners: new Set(['user_o']),
      placed: new Set<string>(),
    },
    ownOrigins: ['https://www.livesites.app'],
    visitorIndex: {
      resolveShare: vi.fn(async () => ({
        item: { app: 'liveplanner', id: 'plan-1' },
        level: 'view',
        siteId: 'site-1',
        tabId: null,
        ...link,
      })),
    },
  } as unknown as PublishContext;
  const go = (name?: string) =>
    publishSite(pc, { ...(name ? { name } : {}), by: 'user_o', byName: null }, () => {});
  return { pc, objects, registry, write, go, asked, advance: (ms: number) => (t += ms) };
}

const YOUTUBE = 'https://www.youtube-nocookie.com';
const PLANNER = 'https://www.liveplanner.app';

describe('publishing a site with videos and embeds', () => {
  it('names each page’s own frames with its file, and their sum in the site’s record', async () => {
    const { go, objects, registry } = setUp(withMedia({ '/': FILM, '/menu': PLAN }));
    const { buildId } = await go('films');
    const frames = (path: string) =>
      objects.get(`sites/site-1/${buildId}/${path}`)!.customMetadata?.frames;
    expect(frames('index.html')).toBe(YOUTUBE);
    expect(frames('menu/index.html')).toBe(PLANNER);
    const record = registry.kv.read('site:site-1') as { frameOrigins?: string[] };
    expect([...(record.frameOrigins ?? [])].sort()).toEqual([PLANNER, YOUTUBE].sort());
  });

  it('serves the film’s still from the site, and asks nothing of YouTube before a press', async () => {
    const { go, objects } = setUp(withMedia({ '/': FILM }));
    const { buildId } = await go('films');
    const html = new TextDecoder().decode(objects.get(`sites/site-1/${buildId}/index.html`)!.body);
    expect(html).toContain('data-v="youtube"');
    expect(html).not.toMatch(/<iframe/);
    expect(html).not.toMatch(/src(set)?="[^"]*(ytimg|youtube)/);
  });

  it('gives a page with none no frames at all', async () => {
    const { go, objects, registry } = setUp(bakerySite());
    const { buildId } = await go('plain');
    expect(objects.get(`sites/site-1/${buildId}/index.html`)!.customMetadata?.frames).toBe(
      undefined,
    );
    expect(
      (registry.kv.read('site:site-1') as { frameOrigins?: string[] }).frameOrigins ?? [],
    ).toEqual([]);
  });

  it('brings a build’s own frames back with it', async () => {
    const { pc, go, write, registry, advance } = setUp(withMedia({ '/': FILM }));
    const first = await go('films');
    advance(1000);
    write(bakerySite());
    await go();
    const read = () =>
      (registry.kv.read('site:site-1') as { frameOrigins?: string[] }).frameOrigins ?? [];
    expect(read()).toEqual([]);
    advance(1000);
    await rollBack(pc, { buildId: first.buildId, by: 'user_o', byName: null });
    expect(read()).toEqual([YOUTUBE]);
  });

  it.each([
    ['an editing link', { level: 'edit' }],
    ['a link that carries comments', { siteId: undefined }],
    ['another site’s link', { siteId: 'site-2' }],
    ['a link to another file', { item: { app: 'liveplanner', id: 'plan-2' } }],
  ])('stops at %s, with nothing uploaded', async (_, link) => {
    const { go, objects, registry } = setUp(withMedia({ '/': PLAN }), link);
    await expect(go('plans')).rejects.toMatchObject({
      error: 'checks_failed',
      status: 422,
      extra: { problems: [{ code: 'embed_not_shared', nodeId: expect.stringMatching(/^m-/) }] },
    });
    expect([...objects.keys()].filter((k) => /^sites\/site-1\/b_/.test(k))).toEqual([]);
    expect(registry.kv.read('site:site-1')).toBeFalsy();
  });
});
