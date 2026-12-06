// Embedded files on a published page (docs/specs/030-knowledgebase/publishing.md "Embedded files on the public site";
// blueprint publishing.md P42, Work Tracker 1609): what a reader with no identity sees of an embed, that a file
// outside the knowledgebase's hands never shows its picture, and that an index that cannot be asked shows none and
// draws the page again at the next read.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { laidOutPagesOf, type Element } from '@liveknowledge/document';
import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { knowledgeKit, page, type Kit } from '../routes/knowledge-test-kit';
import type { DocumentEnv } from '../types';
import { handlePublicSite } from './public-site';
import { publishedEmbedsRedrawStep } from './published-schema';
import {
  askEmbedScopes,
  embedLinkHost,
  embeddedItems,
  EMBED_PICTURE_PREFIX,
  embedStandIn,
  soleEmbed,
} from './published-embeds';

// The index the knowledgebase asks: which items stand in its scope. Every other push it makes is taken and dropped.
const index = vi.hoisted(() => ({
  embedScopes: vi.fn<(host: string, ids: readonly string[]) => Promise<string[]>>(),
  present: true,
}));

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
  index.embedScopes.mockImplementation(async (_host, ids) =>
    ids.filter((id) => id.startsWith('mine')),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

const ORIGIN = 'https://www.liveknowledge.app';
const POSTER = 'data:image/webp;base64,UklGRkVNQkVE';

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
      embed('e6', 'mine3', 1600, { livePoster: 'data:image/webp;base64,T1VSUw==' }),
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
      `<img class="embed-picture" src="${POSTER}" alt="Workers &lt;Architecture&gt;"`,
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
    expect(ours).toContain('href="data:image/webp;base64,T1VSUw=="');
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
    expect(await askEmbedScopes(env, 'kb', [])).toEqual({ shown: new Set(), failed: false });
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
    expect(await askEmbedScopes(env, 'kb', ['mine1'])).toEqual({ shown: new Set(), failed: true });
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
    expect(embedStandIn(other, new Set(), pictures)).toBe(other);
    expect(embedStandIn(el, new Set(['mine1']), pictures)).toMatchObject({
      id: 'e1',
      type: 'image',
      imageId: `${EMBED_PICTURE_PREFIX}e1`,
      objectFit: 'contain',
      alt: 'Workers <Architecture>',
      width: 400,
      height: 300,
    });
    expect(pictures.get(`${EMBED_PICTURE_PREFIX}e1`)).toBe(POSTER);
    expect(embedStandIn(el, new Set(), new Map())).toMatchObject({
      type: 'shape',
      label: 'Workers <Architecture>\nOnly people with access can see this diagram.',
    });
    const bare = embed('e2', 'mine1', 0, { livePoster: undefined, liveName: undefined });
    expect(embedStandIn(bare as unknown as Element, new Set(['mine1']), new Map())).toMatchObject({
      type: 'shape',
      label: 'Untitled diagram\nA livediagram file, shown live to people with access.',
    });
  });
});
