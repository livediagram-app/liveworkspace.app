import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSiteFromTemplate, SITE_TEMPLATES } from '@livesites/templates/site';
import { sitePictureFacts } from '@livesites/api-schema';
import type { Site, SiteNode } from '@livesites/design/site';
import { makeTestRouteContext } from './routes/test-route-context';
import { handleSites } from './routes/sites';
import { sqliteD1, type SqliteD1 } from './test-sqlite-d1';

// A site drawn by its tab's render.svg and by the Explorer's preview (docs/specs/030-site/site-picture.md): which page,
// which width, and which pictures, by the rules the site serves them by.

const media = vi.hoisted(() => ({ bytes: vi.fn() }));
vi.mock('./media', async (actual) => ({
  ...(await actual<typeof import('./media')>()),
  mediaClient: () => media,
}));
const servable = vi.hoisted(() => ({ ids: new Set<string>(), fails: false }));
vi.mock('./db', async (actual) => ({
  ...(await actual<typeof import('./db')>()),
  servableImageIds: async (_env: unknown, _site: string, ids: string[]) => {
    if (servable.fails) throw new Error('storage reset');
    return new Set(ids.filter((id) => servable.ids.has(id)));
  },
}));
const web = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('./publish/pictures', async (actual) => ({
  ...(await actual<typeof import('./publish/pictures')>()),
  fetchWebPicture: web.fetch,
}));
// No face comes in a test: words are drawn as text, which the assertions read.
vi.mock('@liveworkspace/api-kit/preview-fonts', () => ({ previewFonts: async () => [] }));

import { drawSite } from './thumbnail';

const bakery = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
const [home, menu] = [bakery.pages[0]!, bakery.pages.find((p) => p.route === '/menu')!];

/** A PNG header of a size: all a drawing reads of a picture. */
function png(width: number, height: number, bytes = 40): Uint8Array {
  const b = new Uint8Array(bytes);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, width);
  new DataView(b.buffer).setUint32(20, height);
  return b;
}
const webp = () => {
  const b = new Uint8Array(40);
  b.set([...'RIFF'].map((c) => c.charCodeAt(0)));
  b.set(
    [...'WEBPVP8X'].map((c) => c.charCodeAt(0)),
    8,
  );
  b.set([99, 0, 0, 49, 0, 0], 24);
  return b;
};
const object = (bytes: Uint8Array) => ({
  owner: '',
  contentType: 'image/png',
  body: new Response(bytes as BodyInit).body,
});

/** The home page's hero alone, its picture at `src`. */
function withPicture(src: string): Site {
  const hero = bakery.sections.find((s) => s.kind === 'hero')!;
  const put = (n: SiteNode): SiteNode => ({
    ...n,
    ...(n.type === 'image' ? { props: { ...n.props, src, alt: 'A loaf' } } : {}),
    ...(n.children ? { children: n.children.map(put) } : {}),
  });
  return { ...bakery, sections: [{ ...hero, root: put(hero.root) }] };
}

let sql: SqliteD1;
const store = (site: Site) => {
  sql = sqliteD1();
  const data = JSON.stringify({ elements: [], site }).replace(/'/g, "''");
  sql.sql.exec(`
    INSERT INTO test_sites (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'owner', 'Shop', 0, 1, 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Site', '${data}', 1);
    INSERT INTO site_tabs (site_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
  `);
};
const render = async (query = '', owner = 'owner') => {
  const res = await handleSites(
    makeTestRouteContext('GET', `/api/sites/d1/tabs/t1/render.svg${query}`, {
      env: sql.env,
      owner,
    }),
  );
  return { res, svg: await res.clone().text(), facts: sitePictureFacts(res.headers)! };
};

beforeEach(() => {
  store(bakery);
  servable.ids = new Set();
  media.bytes.mockReset().mockResolvedValue(null);
  web.fetch.mockReset().mockResolvedValue(null);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('render.svg for a site', () => {
  it('draws the home page with its real words, never cached', async () => {
    const { res, svg, facts } = await render();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(svg).toContain('Bread at six,');
    expect(svg).toContain('width="1440" height="2800"');
    expect(facts).toMatchObject({ width: 1440, height: 2800, ownType: false, notDrawnCount: 0 });
    expect(facts.below.at(-1)!.kind).toBe('footer');
  });

  it.each([
    ['its id', menu.id],
    ['its route', '/menu'],
    ['its place', '2'],
    ['its title', 'menu'],
  ])('draws only the page named by %s', async (_, ref) => {
    const { svg, facts } = await render(`?page=${encodeURIComponent(ref)}`);
    expect(svg).not.toContain('Bread at six,');
    expect(
      facts.shown.some((s) => bakery.sections.find((x) => x.id === s.id)!.pageId === menu.id),
    ).toBe(true);
    expect(
      [...facts.shown, ...facts.below].some(
        (s) => bakery.sections.find((x) => x.id === s.id)!.pageId === home.id,
      ),
    ).toBe(false);
  });

  it('draws one section alone, at the breakpoint asked for', async () => {
    const hero = bakery.sections.find((s) => s.kind === 'hero')!;
    const { facts } = await render(`?section=${hero.id}&breakpoint=phone`);
    expect(facts).toMatchObject({ width: 402, shown: [{ id: hero.id, kind: 'hero' }], below: [] });
    expect((await render('?breakpoint=tablet')).facts.width).toBe(834);
  });

  it('refuses a page, a section or a width there is none of, and a stranger', async () => {
    expect((await render('?page=Nope')).res.status).toBe(404);
    expect((await render('?section=nope')).res.status).toBe(404);
    expect((await render('?breakpoint=watch')).res.status).toBe(400);
    expect((await render('', 'stranger')).res.status).toBe(403);
  });

  it('answers 422 in words for a site it can’t draw, never a blank picture', async () => {
    servable.fails = true;
    const failed = (await render()).res;
    servable.fails = false;
    expect(failed.status).toBe(422);
    expect(await failed.json()).toMatchObject({ error: 'picture_failed' });
    store({ ...bakery, sections: [] });
    const empty = (await render()).res;
    expect(empty.status).toBe(422);
    expect(await empty.json()).toMatchObject({ message: expect.stringContaining('no sections') });
  });
});

describe('its pictures', () => {
  it('are the site’s own when it may serve them, and a labelled block when it may not', async () => {
    store(withPicture('/api/images/mine'));
    media.bytes.mockResolvedValue(object(png(800, 600)));
    const refused = await render();
    expect(media.bytes).not.toHaveBeenCalled();
    expect(refused.svg).toContain('Picture: A loaf');
    expect(refused.facts.notDrawn[0]).toContain('not found, or this site may not show it');
    servable.ids.add('mine');
    media.bytes.mockResolvedValue(object(png(800, 600)));
    const drawn = await render();
    expect(drawn.svg).toContain('<image');
    expect(drawn.facts.notDrawnCount).toBe(0);
    // Named for the site, which may hold its space's own copy (media.md "Pictures follow their file").
    expect(media.bytes).toHaveBeenCalledWith('mine', 'd1');
  });

  it('at an outside address come through the guarded fetch, held to the picture’s own limit', async () => {
    store(withPicture('https://pictures.example/loaf.png'));
    web.fetch.mockResolvedValue(png(800, 600));
    expect((await render('?for=png')).svg).toContain('<image');
    expect(web.fetch).toHaveBeenCalledWith('https://pictures.example/loaf.png', {
      timeoutMs: 5000,
      maxBytes: 2 * 1024 * 1024,
    });
    web.fetch.mockResolvedValue(null);
    expect((await render('?for=png')).facts.notDrawn[0]).toContain('did not answer');
  });

  it('too large for a PNG, or in a format it can’t read, say so and still draw as SVG', async () => {
    store(withPicture('/api/images/mine'));
    servable.ids.add('mine');
    media.bytes.mockImplementation(async () => object(png(4000, 3000)));
    expect((await render('?for=png')).facts.notDrawn[0]).toContain('too large to draw here');
    expect((await render()).facts.notDrawnCount).toBe(0);
    media.bytes.mockImplementation(async () => object(webp()));
    expect((await render('?for=png')).facts.notDrawn[0]).toContain('WebP');
    expect((await render()).svg).toContain('data:image/webp;base64,');
  });
});

describe('the Explorer’s preview of a site', () => {
  const preview = () => drawSite(sql.env, { id: 'd1', name: 'Shop' }, null);

  it('is the top of the home page in plain SVG, which every browser draws in an <img>', async () => {
    const svg = (await preview())!;
    expect(svg).toContain('width="1440" height="900"');
    expect(svg).toContain('Bread at six,');
    // What some readers of a picture drop, leaving a white page with a speck of text.
    expect(svg).not.toContain('foreignObject');
  });

  it('fetches no outside address, and fills a first screen for a short page', async () => {
    store(withPicture('https://pictures.example/loaf.png'));
    const svg = (await preview())!;
    expect(web.fetch).not.toHaveBeenCalled();
    expect(svg).toContain('height="900"');
  });

  it('is nothing for a site with no pages or no sections: its card shows its icon', async () => {
    store({ ...bakery, sections: [] });
    expect(await preview()).toBeNull();
    store({ ...bakery, pages: [], sections: [] });
    expect(await preview()).toBeNull();
  });
});
