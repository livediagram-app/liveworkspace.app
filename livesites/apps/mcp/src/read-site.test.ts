import { afterEach, describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts).
vi.mock('./image-result', () => ({
  tabPreview: async (tab: { id: string }) => [
    {
      type: 'image',
      data: `png:${tab.id}`,
      mimeType: 'image/png',
    },
  ],
}));

import type { Env } from '@liveworkspace/mcp-kit/env';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { readSiteItem, revFromEtag } from './read-site';

// read_site reads a view (docs/specs/015-api/mcp-server.md §4.2; docs/specs/024-agents/
// site-views.md, R24): the outline by default, fitted to 8,000 tokens, its text first.

const LIVE_DOC = {
  id: 'd1',
  name: 'Roadmap',
  tabs: [
    { id: 't1', name: 'Plan' },
    { id: 't2', name: 'Risks' },
  ],
};
const TAB = { id: 't1', name: 'Plan', rev: 41, elements: [{ id: 'a', type: 'text' }] };
const OUTLINE = 'tab t1 "Plan" · 1 element: 1 box · rev 41\ntext a';

type Answer = Response | (() => Response);

function api(answers: { view?: Answer; doc?: unknown; tab?: unknown; publish?: Answer } = {}) {
  const requests: URL[] = [];
  const env = {
    API: {
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.searchParams.has('view')) {
          const view = answers.view ?? new Response(OUTLINE, { headers: { ETag: 'W/"41"' } });
          return typeof view === 'function' ? view() : view;
        }
        if (url.pathname.endsWith('/publish')) {
          const p = answers.publish ?? Response.json({}, { status: 503 });
          return typeof p === 'function' ? p() : p;
        }
        if (/\/tabs\/[^/]+$/.test(url.pathname)) return Response.json({ tab: answers.tab ?? TAB });
        return Response.json({ site: answers.doc ?? LIVE_DOC });
      },
    },
  } as unknown as Env;
  return { env, requests };
}

afterEach(() => vi.restoreAllMocks());
const quiet = () => vi.spyOn(console, 'info').mockImplementation(() => {});

describe('readSiteItem', () => {
  it("reads the first tab's outline through the MCP door at the default budget (VW45, VW57)", async () => {
    quiet();
    const { env, requests } = api();
    const result = await readSiteItem(env, 'tok', { siteId: 'd1' });
    const view = requests.find((r) => r.searchParams.has('view'))!;
    expect(view.pathname).toBe('/api/sites/d1/tabs/t1');
    expect(Object.fromEntries(view.searchParams)).toEqual({
      view: 'outline',
      door: 'mcp',
      budget: '8000',
    });
    expect(result.content).toEqual([
      {
        type: 'text',
        text: `${OUTLINE}\n{"id":"d1","name":"Roadmap","tab":{"id":"t1","name":"Plan","rev":41},"tabs":[{"id":"t1","name":"Plan"},{"id":"t2","name":"Risks"}],"url":"https://www.livesites.app/site/d1"}`,
      },
    ]);
    expect(result.structuredContent).toEqual({
      id: 'd1',
      name: 'Roadmap',
      tab: { id: 't1', name: 'Plan', rev: 41, view: 'outline', text: OUTLINE },
      tabs: LIVE_DOC.tabs,
      url: 'https://www.livesites.app/site/d1',
    });
    // One plain read, to see whether the tab holds a site (whose view is the default there, site-for-agents.md).
    expect(
      requests.filter((r) => /\/tabs\/t1$/.test(r.pathname) && !r.searchParams.has('view')),
    ).toHaveLength(1);
  });

  it('passes the view and its arguments through', async () => {
    quiet();
    const { env, requests } = api();
    await readSiteItem(env, 'tok', {
      siteId: 'd1',
      tabId: 't2',
      view: 'layout',
      budget: 500,
      only: 'c991',
      ref: 'x',
      q: 'pay',
      coarse: true,
      all: false,
      style: true,
    });
    const view = requests.find((r) => r.searchParams.has('view'))!;
    expect(view.pathname).toBe('/api/sites/d1/tabs/t2');
    expect(Object.fromEntries(view.searchParams)).toEqual({
      view: 'layout',
      door: 'mcp',
      budget: '500',
      only: 'c991',
      ref: 'x',
      q: 'pay',
      coarse: '1',
      style: '1',
    });
  });

  it('reads the first tab a tab-scoped grant reaches when none is named', async () => {
    quiet();
    const scoped = {
      ...LIVE_DOC,
      tabs: [
        { id: 't0', name: '', outOfScope: true },
        { id: 'tc', name: 'Roadmap', connection: { id: 'c1' } },
        { id: 't1', name: 'Plan' },
      ],
    };
    const { env, requests } = api({ doc: scoped });
    await readSiteItem(env, 'tok', { siteId: 'd1' });
    const view = requests.find((r) => r.searchParams.has('view'))!;
    expect(view.pathname).toBe('/api/sites/d1/tabs/t1');
  });

  it('attaches a PNG only on request, from the plain tab read in parallel (VW48)', async () => {
    quiet();
    const { env } = api();
    const result = await readSiteItem(env, 'tok', { siteId: 'd1', image: true });
    expect(result.content.at(-1)).toEqual({ type: 'image', data: 'png:t1', mimeType: 'image/png' });
  });

  it('returns the elements with format json, with or without the PNG', async () => {
    quiet();
    const { env, requests } = api();
    const result = await readSiteItem(env, 'tok', { siteId: 'd1', format: 'json' });
    expect(result.structuredContent).toEqual({
      id: 'd1',
      name: 'Roadmap',
      tab: { id: 't1', name: 'Plan', rev: 41, elements: TAB.elements },
      tabs: LIVE_DOC.tabs,
      url: 'https://www.livesites.app/site/d1',
    });
    expect(requests.some((r) => r.searchParams.has('view'))).toBe(false);
    const withImage = await readSiteItem(env, 'tok', {
      siteId: 'd1',
      format: 'json',
      image: true,
    });
    expect(withImage.content.map((c) => c.type)).toEqual(['text', 'image']);
  });

  it('refuses an unknown tab, naming the tabs there are, and a site without tabs', async () => {
    quiet();
    const { env } = api();
    const named = await readSiteItem(env, 'tok', { siteId: 'd1', tabId: 'elsewhere' });
    expect(named).toEqual({
      content: [
        { type: 'text', text: 'No tab "elsewhere" in this site. Tabs: Plan (t1), Risks (t2).' },
      ],
      isError: true,
    });
    const empty = api({ doc: { ...LIVE_DOC, tabs: [] } });
    expect(await readSiteItem(empty.env, 'tok', { siteId: 'd1' })).toEqual({
      content: [{ type: 'text', text: 'That site has no tabs.' }],
      isError: true,
    });
  });
});

describe('readSiteItem refusals', () => {
  const refusal = (status: number, body: unknown) => () => Response.json(body, { status });

  it('turns a ref refusal into a correctable result naming the candidates', async () => {
    quiet();
    const { env } = api({
      view: refusal(400, {
        error: 'target_ambiguous',
        message: '"e4" matches 2 elements now',
        input: 'e4',
        candidates: [
          { ref: 'e4a8', kind: 'square', label: 'Payments' },
          { ref: 'e4f1', kind: 'text', label: null },
        ],
        stale: false,
      }),
    });
    expect(await readSiteItem(env, 'tok', { siteId: 'd1', view: 'show', ref: 'e4' })).toEqual({
      content: [
        {
          type: 'text',
          text: '"e4" matches 2 elements now. Candidates: square e4a8 "Payments"; text e4f1',
        },
      ],
      isError: true,
    });
    const gone = api({
      view: refusal(404, {
        error: 'target_not_found',
        message: 'no element "zz"',
        input: 'zz',
        candidates: [],
        stale: false,
      }),
    });
    expect(
      (await readSiteItem(gone.env, 'tok', { siteId: 'd1', view: 'show', ref: 'zz' })).content,
    ).toEqual([{ type: 'text', text: 'no element "zz"' }]);
  });

  it("passes a refused parameter's message on", async () => {
    quiet();
    const { env } = api({
      view: refusal(400, {
        error: 'invalid_value',
        message: 'only takes an element, not an arrow',
      }),
    });
    expect(await readSiteItem(env, 'tok', { siteId: 'd1', only: 'arr' })).toMatchObject({
      isError: true,
      content: [{ text: 'only takes an element, not an arrow' }],
    });
  });

  it('throws what the model cannot correct', async () => {
    quiet();
    const plain = (status: number, text: string) => () => new Response(text, { status });
    await expect(
      readSiteItem(api({ view: plain(404, 'not json') }).env, 'tok', { siteId: 'd1' }),
    ).rejects.toThrow('api 404');
    await expect(
      readSiteItem(api({ view: refusal(404, { error: 'not_found' }) }).env, 'tok', {
        siteId: 'd1',
      }),
    ).rejects.toThrow('api 404');
    await expect(
      readSiteItem(api({ view: refusal(400, null) }).env, 'tok', { siteId: 'd1' }),
    ).rejects.toThrow('api 400');
    await expect(
      readSiteItem(api({ view: plain(403, 'no') }).env, 'tok', { siteId: 'd1' }),
    ).rejects.toThrow('api 403');
    await expect(
      readSiteItem(api({ view: plain(200, OUTLINE) }).env, 'tok', { siteId: 'd1' }),
    ).rejects.toThrow('without its tab revision');
  });
});

describe('revFromEtag', () => {
  it('reads the weak ETag the tab read carries', () => {
    expect(revFromEtag('W/"41"')).toBe(41);
    expect(revFromEtag('"41"')).toBeNull();
    expect(revFromEtag(null)).toBeNull();
  });
});

// docs/specs/024-agents/site-views.md: the components view is the site's, not one tab's.
describe('readSiteItem view components', () => {
  it('reads the site view through the MCP door and answers its text as components', async () => {
    quiet();
    const { env, requests } = api({ view: new Response('component nav "Nav" 100x40 · 1 element') });
    const result = await readSiteItem(env, 'tok', {
      siteId: 'd1',
      view: 'components',
      budget: 500,
    });
    const view = requests.find((r) => r.searchParams.has('view'))!;
    expect(view.pathname).toBe('/api/sites/d1');
    expect(Object.fromEntries(view.searchParams)).toEqual({
      view: 'components',
      door: 'mcp',
      budget: '500',
    });
    expect(result.structuredContent).toMatchObject({
      id: 'd1',
      components: 'component nav "Nav" 100x40 · 1 element',
    });
  });

  it('answers a refused view in words, and throws a fault', async () => {
    quiet();
    const refused = api({
      view: () =>
        Response.json({ error: 'bad_request', message: 'budget too small' }, { status: 400 }),
    });
    const out = await readSiteItem(refused.env, 'tok', { siteId: 'd1', view: 'components' });
    expect(out).toMatchObject({ isError: true, content: [{ text: 'budget too small' }] });
    const down = api({ view: () => new Response('down', { status: 503 }) });
    await expect(
      readSiteItem(down.env, 'tok', { siteId: 'd1', view: 'components' }),
    ).rejects.toThrow();
  });
});

// The site view (docs/specs/024-agents/site-for-agents.md "The site view").
describe('readSiteItem, a site', () => {
  const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
  const SITE_TAB = { ...TAB, site };
  const STATUS = {
    state: 'live',
    address: { url: 'https://www.livesites.app/live/harbour/' },
    changes: 0,
    can: { publish: true, manage: true, signedIn: true },
  };

  it('reads a tab holding a site as its site view by default, with the publish state', async () => {
    quiet();
    const { env, requests } = api({ tab: SITE_TAB, publish: () => Response.json(STATUS) });
    const result = await readSiteItem(env, 'tok', { siteId: 'd1' });
    expect(requests.some((r) => r.searchParams.has('view'))).toBe(false);
    const text = (result.content[0] as { text: string }).text;
    expect(text).toMatch(/^site "Harbour/);
    expect(text).toContain('publishing: live at https://www.livesites.app/live/harbour/');
    expect(result.structuredContent).toMatchObject({ tab: { id: 't1', rev: 41, view: 'site' } });
  });

  it('reads one page by ref, and names the pages when a ref names none', async () => {
    quiet();
    const { env } = api({ tab: SITE_TAB });
    const page = await readSiteItem(env, 'tok', { siteId: 'd1', view: 'site', ref: '/' });
    expect((page.content[0] as { text: string }).text).toMatch(/^page 1 /);
    const none = await readSiteItem(env, 'tok', { siteId: 'd1', view: 'site', ref: '/nowhere' });
    expect(none.isError).toBe(true);
    expect((none.content[0] as { text: string }).text).toContain('No page or section "/nowhere"');
  });

  it('says how to start one on a tab with no site', async () => {
    quiet();
    const { env } = api();
    const result = await readSiteItem(env, 'tok', { siteId: 'd1', view: 'site' });
    expect((result.content[0] as { text: string }).text).toContain('This tab has no site yet.');
  });
});
