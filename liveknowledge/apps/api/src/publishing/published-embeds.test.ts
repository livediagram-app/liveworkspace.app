// Embedded files on a published page (docs/specs/030-knowledgebase/publishing.md "Embedded files on the public site";
// blueprint publishing.md P42, Work Tracker 1609): what a reader with no identity sees of an embed, that a file
// outside the knowledgebase's hands never shows its picture, that an index that cannot be asked shows none and
// draws the page again at the next read, and (P43) that a file's own vector preview is drawn, kept, served under the
// site in both appearances and drawn again when the file changes or the media service comes back.
import { COARSE_PICTURE, OTHER_COARSE_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { laidOutPagesOf, type Element } from '@liveknowledge/document';
import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { knowledgeKit, page, type Kit } from '../routes/knowledge-test-kit';
import type { DocumentEnv } from '../types';
import { handlePublicSite } from './public-site';
import { publishedEmbedsRedrawStep } from './published-schema';
import { PUBLISH_PURGE_HEADER } from './publishing-routes';
import {
  cleanEmbedSvg,
  embedPictureId,
  EMBED_SVG_MAX_CHARS,
  isEmbedPictureId,
} from './embed-pictures';
import { embedIsStale, EMBED_RECHECK_MS } from './embed-freshness';
import {
  askEmbedScopes,
  embedLinkHost,
  embeddedItems,
  EMBED_PICTURE_PREFIX,
  embedStandIn,
  soleEmbed,
} from './published-embeds';

// The index the knowledgebase asks: which items stand in its scope, each with its last change (`versions`, else 100).
// Every other push it makes is taken and dropped.
const index = vi.hoisted(() => ({
  embedScopes:
    vi.fn<(host: string, ids: readonly string[]) => Promise<{ id: string; updatedAt: number }[]>>(),
  present: true,
  versions: new Map<string, number>(),
}));

// The media service's embed door: each file's SVG in the asked appearance. Absent unless a test turns it on.
const media = vi.hoisted(() => ({
  embedPreview:
    vi.fn<
      (
        host: string,
        id: string,
        appearance: 'light' | 'dark',
      ) => Promise<{ svg: string; version: number } | null>
    >(),
  present: false,
}));

vi.mock('../media', async (original) => {
  const real = await original<typeof import('../media')>();
  return {
    ...real,
    mediaClient: (env: Parameters<typeof real.mediaClient>[0]) =>
      media.present
        ? new Proxy(
            {},
            { get: (_t, key) => (key === 'embedPreview' ? media.embedPreview : async () => null) },
          )
        : real.mediaClient(env),
  };
});

vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  const real = await original<typeof import('../index-service')>();
  const client = new Proxy(
    {},
    {
      get: (_t, key) => (key === 'embedScopes' ? index.embedScopes : async () => undefined),
    },
  );
  return {
    ...real,
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
    indexAppClient: () => (index.present ? client : null),
  };
});

beforeEach(() => {
  index.present = true;
  index.embedScopes.mockReset();
  index.versions = new Map();
  index.embedScopes.mockImplementation(async (_host, ids) =>
    ids
      .filter((id) => id.startsWith('mine'))
      .map((id) => ({ id, updatedAt: index.versions.get(id) ?? 100 })),
  );
  media.present = false;
  media.embedPreview.mockReset();
  media.embedPreview.mockImplementation(async (_host, id, appearance) => ({
    svg: drawn(`${id} ${appearance} v${index.versions.get(id) ?? 100}`),
    version: index.versions.get(id) ?? 100,
  }));
});

// A file's preview as its app draws it, with a little of everything a picture must not carry.
const drawn = (label: string) =>
  `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)">` +
  `<style>@import url(https://fonts.example/x.css); .t{fill:url(#g)}</style>` +
  `<script>alert(1)</script><text class="t">${label}</text>` +
  `<image href="https://tracker.example/p.png"/></svg>`;

afterEach(() => {
  vi.restoreAllMocks();
});

const ORIGIN = 'https://www.liveknowledge.app';
const POSTER = COARSE_PICTURE;

const SHEET = laidOutPagesOf({ id: 's', name: 's', elements: [] })[0]!;
const ox = SHEET.rect.x;
const oy = SHEET.rect.y;

const para = (id: string, text: string) => ({ id, type: 'paragraph', runs: [{ text }] });
const zone = (id: string, y: number, extra: object = {}) => ({
  id,
  type: 'zone',
  zone: 'object',
  width: 400,
  height: 300,
  at: { page: SHEET.id, x: 0, y },
  ...extra,
});
const embed = (id: string, itemId: string, y: number, extra: object = {}) => ({
  id,
  type: 'video',
  embedProvider: 'live',
  x: ox,
  y: oy + y,
  width: 400,
  height: 300,
  liveItem: { app: 'livediagram', itemId },
  liveName: 'Workers <Architecture>',
  livePoster: POSTER,
  ...extra,
});
const box = (id: string, y: number) => ({
  id,
  type: 'shape',
  shape: 'square',
  x: ox + 20,
  y: oy + y,
  width: 100,
  height: 40,
  label: 'Caption',
});

const ARCH = page(
  'arch',
  'Architecture',
  [
    para('b1', 'The Workers.'),
    zone('z1', 0),
    zone('z2', 400, { align: 'left' }),
    zone('z3', 800),
    zone('z4', 1200),
    zone('z5', 1600),
    para('b2', 'After.'),
  ],
  {
    elements: [
      // Ours, with its picture: shown.
      embed('e1', 'mine1', 0),
      // Someone else's: its name and why, never its picture.
      embed('e2', 'theirs1', 400, {
        liveItem: { app: 'liveplanner', itemId: 'theirs1' },
        livePoster: 'data:image/webp;base64,VEhFSVJT',
      }),
      // Ours, but with no picture kept.
      embed('e3', 'mine2', 800, { livePoster: undefined, liveName: '' }),
      // A drawing mixing someone else's embed with a caption.
      embed('e4', 'theirs2', 1200, { livePoster: 'data:image/webp;base64,TUlYRUQ=' }),
      box('e5', 1220),
      // A drawing mixing our embed with a caption.
      embed('e6', 'mine3', 1600, { livePoster: OTHER_COARSE_PICTURE }),
      box('e7', 1620),
    ],
  },
);

const setUp = () => knowledgeKit({}, [ARCH]);

const publish = (kit: Kit) =>
  kit.call('editor', 'PUT', `/api/documents/kb/publishing`, {
    address: 'handbook',
    root: null,
    noindex: false,
    showWriters: false,
  });

const read = (kit: Kit, path: string) =>
  handlePublicSite(new Request(`${ORIGIN}${path}`), kit.db.env, () => {});

const figureOf = (html: string, from: string) => {
  const at = html.indexOf(from);
  return at < 0 ? '' : html.slice(at, html.indexOf('</figure>', at));
};

describe("a published page's embeds", () => {
  it('shows a file in the knowledgebase’s hands as a card with its picture, to a reader with no identity', async () => {
    const kit = await setUp();
    expect((await publish(kit)).status).toBe(200);
    const res = await read(kit, '/kb/handbook');
    expect(res.headers.get('Content-Security-Policy')).toContain("img-src 'self' data:;");
    const html = await res.text();
    const card = figureOf(
      html,
      '<figure class="zone zone-embed align-center" style="max-width:400px">',
    );
    expect(card).not.toBe('');
    expect(card).toContain('<span class="embed-name">Workers &lt;Architecture&gt;</span>');
    expect(card).toContain(
      `<img class="embed-picture embed-poster" src="${POSTER}" alt="Workers &lt;Architecture&gt;"`,
    );
    expect(card).toContain(
      '<a class="embed-open" href="https://www.livediagram.app/document/mine1" target="_blank" rel="noopener noreferrer">Open in livediagram',
    );
    // The index was asked once, for the knowledgebase, about every embed on the page.
    expect(index.embedScopes).toHaveBeenCalledWith('kb', [
      'mine1',
      'theirs1',
      'mine2',
      'theirs2',
      'mine3',
    ]);
  });

  it('shows a file outside its hands by name and why, never its picture', async () => {
    const kit = await setUp();
    await publish(kit);
    const html = await (await read(kit, '/kb/handbook')).text();
    const card = figureOf(html, '<figure class="zone zone-embed align-left"');
    expect(card).toContain('Only people with access can see this plan.');
    expect(card).toContain('href="https://www.liveplanner.app/project/theirs1"');
    expect(card).toContain('Open in liveplanner');
    expect(html).not.toContain('VEhFSVJT');
  });

  it('says a file in its hands with no picture is shown live to people with access', async () => {
    const kit = await setUp();
    await publish(kit);
    const html = await (await read(kit, '/kb/handbook')).text();
    expect(html).toContain('<span class="embed-name">Untitled diagram</span>');
    expect(html).toContain('A livediagram file, shown live to people with access.');
  });

  it('draws a mixed zone with each embed’s stand-in: its picture whole, or its name and why', async () => {
    const kit = await setUp();
    await publish(kit);
    const html = await (await read(kit, '/kb/handbook')).text();
    const words = (figure: string) => figure.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const theirs = figureOf(html, '<figure class="zone zone-object align-center"');
    expect(theirs).toContain('Caption');
    expect(theirs).not.toContain('TUlYRUQ=');
    expect(words(theirs)).toMatch(
      /Workers &lt;Architecture&gt;.*Only people with access can see this diagram\./,
    );
    const ours = figureOf(
      html.slice(html.indexOf(theirs) + theirs.length),
      '<figure class="zone zone-object',
    );
    expect(ours).toContain(`href="${OTHER_COARSE_PICTURE}"`);
    expect(ours).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(ours).toContain('aria-label="Workers &lt;Architecture&gt;"');
  });

  it('shows no picture while the index cannot be asked, and draws the page again at the next read', async () => {
    const kit = await setUp();
    // Down for the publish and the first read.
    index.embedScopes
      .mockRejectedValueOnce(new Error('index down'))
      .mockRejectedValueOnce(new Error('index down'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await publish(kit);
    const first = await (await read(kit, '/kb/handbook')).text();
    expect(first).not.toContain(POSTER);
    expect(first).toContain('Only people with access can see this diagram.');
    expect(console.warn).toHaveBeenCalledWith(
      '[publishing] embed_scopes_failed',
      expect.objectContaining({ documentId: 'kb', asked: 5 }),
    );
    // The next read (the edge's copy gone) draws the page again, and the index answers this time.
    const again = await (await read(kit, '/kb/handbook')).text();
    expect(again).toContain(POSTER);
    // Once answered, a read draws nothing more.
    const calls = index.embedScopes.mock.calls.length;
    await read(kit, '/kb/handbook');
    expect(index.embedScopes.mock.calls.length).toBe(calls);
  });

  it('shows nothing, and asks nothing again, with no index at all', async () => {
    index.present = false;
    const kit = await setUp();
    await publish(kit);
    const html = await (await read(kit, '/kb/handbook')).text();
    expect(html).not.toContain(POSTER);
    expect(html).toContain('Only people with access can see this diagram.');
    expect(index.embedScopes).not.toHaveBeenCalled();
  });
});

describe('a site published before embeds were cards', () => {
  it('draws every page again once, at the next read (schema step 49)', async () => {
    const kit = await setUp();
    await publish(kit);
    await read(kit, '/kb/handbook');
    // As drawn before: the embed's snapshot sliced into its box, and nothing marked.
    kit.db.sql.exec("UPDATE published_pages SET html = '<p>sliced</p>'");
    expect(await (await read(kit, '/kb/handbook?again')).text()).toContain('sliced');
    publishedEmbedsRedrawStep((query) => kit.db.sql.exec(query));
    const html = await (await read(kit, '/kb/handbook?redrawn')).text();
    expect(html).not.toContain('sliced');
    expect(html).toContain('zone-embed');
  });
});

describe('askEmbedScopes', () => {
  const env = {} as DocumentEnv;
  it('asks nothing for no embeds, and asks ITEM_SCOPES_MAX at a time', async () => {
    expect(await askEmbedScopes(env, 'kb', [])).toEqual({ shown: new Map(), failed: false });
    expect(index.embedScopes).not.toHaveBeenCalled();
    const ids = Array.from({ length: ITEM_SCOPES_MAX + 1 }, (_, i) => `mine${i}`);
    const answer = await askEmbedScopes(env, 'kb', ids);
    expect(answer.failed).toBe(false);
    expect(answer.shown.size).toBe(ITEM_SCOPES_MAX + 1);
    expect(index.embedScopes.mock.calls.map((c) => c[1].length)).toEqual([ITEM_SCOPES_MAX, 1]);
  });

  it('logs a refusal that is not an Error too', async () => {
    index.embedScopes.mockRejectedValueOnce('nope');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await askEmbedScopes(env, 'kb', ['mine1'])).toEqual({ shown: new Map(), failed: true });
    expect(warn).toHaveBeenCalledWith(
      '[publishing] embed_scopes_failed',
      expect.objectContaining({ error: 'nope' }),
    );
  });
});

describe('the pieces', () => {
  const el = embed('e1', 'mine1', 0) as unknown as Element;
  const other = box('e2', 0) as unknown as Element;

  it("builds Open for the app's own address, staging's on staging", () => {
    expect(embedLinkHost({})).toBe('www.liveknowledge.app');
    expect(embedLinkHost({ APP_BASE_URL: 'https://staging.liveknowledge.app' })).toBe(
      'staging.liveknowledge.app',
    );
    expect(embedLinkHost({ APP_BASE_URL: 'not a url' })).toBe('www.liveknowledge.app');
  });

  it('finds a zone’s sole embed and the items embeds show', () => {
    expect(soleEmbed([el])).toBe(el);
    expect(soleEmbed([el, other])).toBeNull();
    expect(soleEmbed([other])).toBeNull();
    expect(embeddedItems([[el, other], [el]])).toEqual(['mine1']);
  });

  it('stands an embed in for a drawing: its picture whole, or a box with its name and why', () => {
    const pictures = new Map<string, string>();
    const look = (shown: string[]) => ({
      shown: new Map(shown.map((id) => [id, 100])),
      pictures: new Map(),
      site: 'handbook',
      host: 'www.liveknowledge.app',
    });
    const used = new Map<string, string>();
    expect(embedStandIn(other, look([]), pictures, used)).toBe(other);
    expect(embedStandIn(el, look(['mine1']), pictures, used)).toMatchObject({
      id: 'e1',
      type: 'image',
      imageId: `${EMBED_PICTURE_PREFIX}e1`,
      objectFit: 'contain',
      alt: 'Workers <Architecture>',
      width: 400,
      height: 300,
    });
    expect(pictures.get(`${EMBED_PICTURE_PREFIX}e1`)).toBe(POSTER);
    expect(embedStandIn(el, look([]), new Map(), used)).toMatchObject({
      type: 'shape',
      label: 'Workers <Architecture>\nOnly people with access can see this diagram.',
    });
    const bare = embed('e2', 'mine1', 0, { livePoster: undefined, liveName: undefined });
    expect(
      embedStandIn(bare as unknown as Element, look(['mine1']), new Map(), used),
    ).toMatchObject({
      type: 'shape',
      label: 'Untitled diagram\nA livediagram file, shown live to people with access.',
    });
  });
});

describe("an embedded file's own picture (P43)", () => {
  const LIGHT = `/kb/handbook/media/${embedPictureId('mine1', 'light', 100)}`;
  const DARK = `/kb/handbook/media/${embedPictureId('mine1', 'dark', 100)}`;

  it('draws a cleared file from its vector preview, light and dark, served cleaned under the site', async () => {
    media.present = true;
    const kit = await setUp();
    await publish(kit);
    const html = await (await read(kit, '/kb/handbook')).text();
    const card = figureOf(
      html,
      '<figure class="zone zone-embed align-center" style="max-width:400px">',
    );
    expect(card).toContain(
      `<picture><source media="(prefers-color-scheme: dark)" srcset="${DARK}"><img class="embed-picture embed-vector" src="${LIGHT}"`,
    );
    expect(card).not.toContain(POSTER);
    // A mixed zone's embed stands in as its light picture, under the site too.
    expect(html).toContain(
      `href="${embedPictureId('mine3', 'light', 100)}"`.replace(
        'href="',
        `href="/kb/handbook/media/`,
      ),
    );
    // Asked only for the files cleared, in both appearances.
    const asked = media.embedPreview.mock.calls.map((c) => `${c[0]} ${c[1]} ${c[2]}`).sort();
    expect(asked).toEqual([
      'kb mine1 dark',
      'kb mine1 light',
      'kb mine2 dark',
      'kb mine2 light',
      'kb mine3 dark',
      'kb mine3 light',
    ]);

    const picture = await read(kit, LIGHT);
    expect(picture.status).toBe(200);
    expect(picture.headers.get('Content-Type')).toBe('image/svg+xml; charset=utf-8');
    expect(picture.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; sandbox; img-src data:",
    );
    expect(picture.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
    const svg = await picture.text();
    expect(svg).toContain('mine1 light v100');
    for (const banned of ['<script', ' onload=', '@import', 'url(https', ' href="https'])
      expect(svg).not.toContain(banned);
    expect(svg).toContain('url(#g)');
    expect(await (await read(kit, DARK)).text()).toContain('mine1 dark v100');
    // A browser holding this version already is told so, without the picture; another version gets it whole.
    const etag = `"${LIGHT.split('/').pop()}"`;
    const held = await handlePublicSite(
      new Request(`${ORIGIN}${LIGHT}`, { headers: { 'If-None-Match': etag } }),
      kit.db.env,
      () => {},
    );
    expect(held.status).toBe(304);
    expect(held.headers.get('ETag')).toBe(etag);
    expect(await held.text()).toBe('');
    const stale = await handlePublicSite(
      new Request(`${ORIGIN}${LIGHT}`, { headers: { 'If-None-Match': '"older"' } }),
      kit.db.env,
      () => {},
    );
    expect(stale.status).toBe(200);
    // Nothing kept for a file outside the knowledgebase's hands, and nothing under an id no page places.
    expect(
      (await read(kit, `/kb/handbook/media/${embedPictureId('theirs1', 'light', 100)}`)).status,
    ).toBe(404);
    // Unpublishing names the pictures, so the edge lets them go.
    const gone = await kit.call('editor', 'DELETE', '/api/documents/kb/publishing');
    expect(JSON.parse(gone.headers.get(PUBLISH_PURGE_HEADER) ?? '[]')).toContain(LIGHT);
    expect((await read(kit, `${LIGHT}?after`)).status).toBe(404);
  });

  it('shows the poster while the media service is down, and the picture at the next read', async () => {
    media.present = true;
    media.embedPreview.mockRejectedValue(new Error('media down'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const kit = await setUp();
    await publish(kit);
    const first = await (await read(kit, '/kb/handbook')).text();
    expect(first).toContain(`src="${POSTER}"`);
    expect(console.warn).toHaveBeenCalledWith(
      '[publishing] embed_picture_failed',
      expect.objectContaining({ documentId: 'kb', error: 'media down' }),
    );
    media.embedPreview.mockReset();
    media.embedPreview.mockImplementation(async (_h, id, appearance) => ({
      svg: drawn(`${id} ${appearance}`),
      version: 100,
    }));
    const again = await (await read(kit, '/kb/handbook?again')).text();
    expect(again).toContain(`src="${LIGHT}"`);
  });

  it('keeps the poster for a preview that is not a clean SVG, or has nothing to draw', async () => {
    media.present = true;
    media.embedPreview.mockImplementation(async (_h, id) =>
      id === 'mine1' ? { svg: '<html>not a picture</html>', version: 100 } : null,
    );
    const kit = await setUp();
    await publish(kit);
    const html = await (await read(kit, '/kb/handbook')).text();
    expect(html).toContain(`src="${POSTER}"`);
    expect(html).not.toContain('/kb/handbook/media/ep-');
  });

  it("draws the page again when an embedded file changes, at the first read after the recheck's wait", async () => {
    media.present = true;
    const kit = await setUp();
    await publish(kit);
    await read(kit, '/kb/handbook');
    index.versions.set('mine1', 200);
    // Within the wait: the same picture, and the index is not asked.
    const calls = index.embedScopes.mock.calls.length;
    expect(await (await read(kit, '/kb/handbook?soon')).text()).toContain(LIGHT);
    expect(index.embedScopes.mock.calls.length).toBe(calls);
    // The wait over: asked once, the changed file's page drawn again with its newer picture.
    kit.db.sql.exec(
      `UPDATE published_site SET embeds_checked_at = embeds_checked_at - ${EMBED_RECHECK_MS}`,
    );
    const html = await (await read(kit, '/kb/handbook?later')).text();
    const NEWER = `/kb/handbook/media/${embedPictureId('mine1', 'light', 200)}`;
    expect(html).toContain(NEWER);
    expect(html).not.toContain(LIGHT);
    expect(await (await read(kit, NEWER)).text()).toContain('mine1 light v200');
    // The older picture is no longer placed.
    expect((await read(kit, `${LIGHT}?old`)).status).toBe(404);
  });

  it('draws the page again when a file comes into or leaves the scope', async () => {
    media.present = true;
    const kit = await setUp();
    await publish(kit);
    expect(await (await read(kit, '/kb/handbook')).text()).toContain('this plan.');
    // theirs1 moves into the knowledgebase's team; mine1 leaves it.
    index.embedScopes.mockImplementation(async (_host, ids) =>
      ids
        .filter((id) => id !== 'mine1' && (id.startsWith('mine') || id === 'theirs1'))
        .map((id) => ({ id, updatedAt: 100 })),
    );
    kit.db.sql.exec(`UPDATE published_site SET embeds_checked_at = 0`);
    const html = await (await read(kit, '/kb/handbook?moved')).text();
    expect(html).not.toContain('this plan.');
    expect(html).toContain(embedPictureId('theirs1', 'light', 100));
    expect(html).not.toContain(LIGHT);
    expect(html).toContain('Only people with access can see this diagram.');
  });
});

describe('the picture pieces', () => {
  it('cleans an SVG: no script, handler, foreign content, outside reference or entity', () => {
    const svg = cleanEmbedSvg(
      `<svg xmlns="http://www.w3.org/2000/svg"><!-- note --><a xlink:href="javascript:alert(1)"><text onclick='x()' onmouseover=y>Hi</text></a>` +
        `<foreignObject><div>html</div></foreignObject><script/><iframe src="https://x"></iframe>` +
        `<image href="data:image/png;base64,AAAA"/><image href='data:image/svg+xml;base64,AAAA'/>` +
        `<rect style="fill:url('https://x/y')" fill="url(#g)"/></svg>`,
    )!;
    expect(svg).toContain(`<text data-x-click='x()' data-x-mouseover=y>Hi</text>`);
    expect(svg).toContain('<image href="data:image/png;base64,AAAA"/>');
    expect(svg).toContain(`<image data-x-href='data:image/svg+xml;base64,AAAA'/>`);
    expect(svg).toContain('<a data-x-xlink-href="javascript:alert(1)">');
    expect(svg).toContain(`style="fill:url('#x-https://x/y')" fill="url(#g)"`);
    for (const banned of [' xlink:href=', 'onclick', 'foreignObject', '<script', 'iframe', 'note'])
      expect(svg).not.toContain(banned);
  });

  it('keeps only an in-picture fragment and a raster data image, and makes every other reference inert', () => {
    const kept = [
      '#g',
      ' #g',
      'data:image/png;base64,AAAA',
      'DATA:Image/PNG;base64,AAAA',
      'data:image/jpeg;base64,AAAA',
      'data:image/gif;base64,AAAA',
      'data:image/webp;base64,AAAA',
    ];
    const inert = [
      'data:,hi',
      'data:text/html,<b>x</b>',
      'data:text/html;base64,AAAA',
      'data:image/svg+xml;base64,AAAA',
      'data:image/png,AAAA',
      'vbscript:msgbox(1)',
      'VBScript:msgbox(1)',
      'JaVaScRiPt:alert(1)',
      ' \t\n\r JAVAscript:alert(1)',
      '\u0001javascript:alert(1)',
      '&#x6A;avascript:alert(1)',
      '&#35;g',
      'https://tracker.example/p.png',
      '//tracker.example/p.png',
      'g',
      '',
    ];
    const link = (value: string) => `<svg><image href="${value}"/></svg>`;
    for (const value of kept) expect(cleanEmbedSvg(link(value))).toBe(link(value));
    for (const value of inert) {
      expect(cleanEmbedSvg(link(value))).toBe(`<svg><image data-x-href="${value}"/></svg>`);
      expect(cleanEmbedSvg(`<svg><use xlink:href='${value}'/></svg>`)).toBe(
        `<svg><use data-x-xlink-href='${value}'/></svg>`,
      );
      expect(cleanEmbedSvg(`<svg><rect fill="url(${value})"/></svg>`)).toBe(
        `<svg><rect fill="url(#x-${value.trimStart()})"/></svg>`,
      );
    }
    const spaced = '<svg><rect fill="url( #g)"/></svg>';
    expect(cleanEmbedSvg(spaced)).toBe(spaced);
  });

  it('stops an animation from setting a link, and keeps one that animates anything else', () => {
    for (const target of ['href', 'xlink:href', ' HREF'])
      expect(cleanEmbedSvg(`<svg><a><set attributeName="${target}" to="#g"/></a></svg>`)).toBe(
        `<svg><a><set data-x-attributename="${target}" to="#g"/></a></svg>`,
      );
    const fill = '<svg><rect><animate attributeName="fill" to="red"/></rect></svg>';
    expect(cleanEmbedSvg(fill)).toBe(fill);
  });

  it('refuses a blocked element left open, a comment left open and one hidden from the first pass', () => {
    expect(cleanEmbedSvg('<svg><script>alert(1)</svg>')).toBeNull();
    expect(cleanEmbedSvg('<svg><!-- open </svg>')).toBeNull();
    expect(cleanEmbedSvg('<svg><script <text>x</text></svg>')).toBeNull();
  });

  it('refuses what is not one whole SVG, an entity, and one too big', () => {
    expect(cleanEmbedSvg('')).toBeNull();
    expect(cleanEmbedSvg('<html></html>')).toBeNull();
    expect(cleanEmbedSvg('<svg><text>cut')).toBeNull();
    expect(cleanEmbedSvg('<!DOCTYPE svg [<!ENTITY a "b">]><svg></svg>')).toBeNull();
    expect(cleanEmbedSvg(`<svg>${'x'.repeat(EMBED_SVG_MAX_CHARS)}</svg>`)).toBeNull();
    expect(cleanEmbedSvg('<?xml version="1.0"?>\n<svg></svg>')).toBe('<svg></svg>');
  });

  it('cleans a picture at the cap, and the worst inputs for each pass, within a CPU budget', () => {
    const fill = (unit: string) =>
      `<svg>${unit.repeat(Math.floor((EMBED_SVG_MAX_CHARS - 20) / unit.length))}</svg>`;
    const shape = '<rect x="1" y="2" width="3" height="4" fill="url(#g)" onclick="x()"/>';
    const worst = [
      shape,
      '<script ',
      '<!--',
      'url(url(',
      ' href="',
      ' on' + ' '.repeat(40),
      '@import ',
      `${' '.repeat(60)}x`,
    ].map(fill);
    for (const svg of worst) expect(svg.length).toBeLessThanOrEqual(EMBED_SVG_MAX_CHARS);
    let cleaned: (string | null)[] = [];
    const took = cpuMsOf(() => {
      cleaned = worst.map((svg) => cleanEmbedSvg(svg));
    });
    expect(cleaned[0]).not.toContain('onclick');
    expect(took).toBeLessThan(cpuBudgetMs(500));
  });

  it('names a picture by file, appearance and version, and knows its own ids', () => {
    expect(embedPictureId('d1', 'dark', 12.7)).toBe('ep-12-dark-d1');
    expect(embedPictureId('d1', 'light', -3)).toBe('ep-0-light-d1');
    expect(isEmbedPictureId('ep-12-dark-d1')).toBe(true);
    for (const id of ['ep-12-sepia-d1', 'ep-x-dark-d1', 'ep-1-dark-', 'ep-1-dark-a/b', 'img_1'])
      expect(isEmbedPictureId(id)).toBe(false);
  });

  it('calls a record stale when its file changed, moved in or out of scope, or still waits for a picture', () => {
    expect(embedIsStale(100, 100)).toBe(false);
    expect(embedIsStale(100, 200)).toBe(true);
    expect(embedIsStale(0, 100)).toBe(true);
    expect(embedIsStale(-1, 100)).toBe(true);
    expect(embedIsStale(-1, undefined)).toBe(false);
    expect(embedIsStale(100, undefined)).toBe(true);
  });
});
