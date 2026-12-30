// Connected content's doors (docs/specs/050-connected-content/blueprints/reads-and-publish.md "The api's doors"): who
// is answered, what a door checks, and that a read failure is said in words with its status.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { handleConnected, sourceOf } from './connected';
import { makeTestRouteContext } from './test-route-context';

const fixtures = { CONNECTED_FIXTURES: 'true' } as unknown as Env;

const call = (
  method: string,
  path: string,
  opts: { env?: Env; body?: unknown; bearer?: string | null } = {},
) => {
  const ctx = makeTestRouteContext(method, path, {
    owner: 'user_a',
    accountUserId: 'user_a',
    env: opts.env ?? fixtures,
    ...(opts.body ? { body: opts.body } : {}),
  });
  if (opts.bearer !== undefined) ctx.bearer = opts.bearer;
  return handleConnected(ctx);
};

afterEach(() => vi.restoreAllMocks());

describe('/api/connected', () => {
  it('asks a caller without their own token to sign in', async () => {
    const res = await call('GET', '/api/connected/items?kind=articles', {
      env: { INDEX_ORIGIN: 'https://index.test' } as unknown as Env,
      bearer: null,
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: 'signed_out',
      message: 'Sign in to connect content.',
    });
  });

  it('lists the person items of a kind, with folders for articles', async () => {
    const res = await call('GET', '/api/connected/items?kind=articles&q=journal');
    const body = await res.json<{ items: { name: string; folder?: boolean }[] }>();
    expect(res.status).toBe(200);
    expect(body.items).toEqual([expect.objectContaining({ name: 'Journal', folder: true })]);
    expect((await call('GET', '/api/connected/items?kind=sheets')).status).toBe(400);
  });

  it('lists a plan forms and a design pages', async () => {
    const formsRes = await call('GET', '/api/connected/forms?planId=plan_classes');
    const forms = await formsRes.json<{ forms: unknown[] }>();
    expect(forms.forms).toHaveLength(1);
    const pagesRes = await call('GET', '/api/connected/design-pages?designId=design_brand');
    const pages = await pagesRes.json<{ pages: unknown[] }>();
    expect(pages.pages).toHaveLength(3);
  });

  it('reads a source, refusing one out of bounds', async () => {
    const ok = await call('POST', '/api/connected/read', {
      body: { source: { kind: 'docs', itemId: 'kb_help', name: 'Help' } },
    });
    expect(ok.status).toBe(200);
    expect((await ok.json<{ content: { kind: string } }>()).content.kind).toBe('docs');
    const bad = await call('POST', '/api/connected/read', {
      body: { source: { kind: 'form', itemId: 'p', tabId: 't', code: 'nope' } },
    });
    expect(bad.status).toBe(400);
  });

  it('serves a picture only an article places, for the editor', async () => {
    const ok = await call('GET', '/api/connected/picture?item=doc_winter_menu&image=fx_buns');
    expect(ok.status).toBe(200);
    expect(ok.headers.get('Content-Type')).toBe('image/png');
    expect(ok.headers.get('Cache-Control')).toBe('private, max-age=3600');
    // A picture of another article, or none at all, is not this article's to show.
    expect(
      (await call('GET', '/api/connected/picture?item=doc_winter_menu&image=fx_oven_door')).status,
    ).toBe(404);
    expect((await call('GET', '/api/connected/picture?item=doc_winter_menu')).status).toBe(400);
    expect(
      (await call('GET', '/api/connected/picture?item=doc_winter_menu&image=fx_buns&tab=%20'))
        .status,
    ).toBe(400);
  });

  it('answers a wireframe page as the elements the conversion reads', async () => {
    const res = await call(
      'GET',
      '/api/connected/wireframe?designId=design_wireframes&pageId=wf_home',
    );
    const body = await res.json<{
      elements: { id: string; text?: string; fontSize?: number }[];
    }>();
    expect(res.status).toBe(200);
    expect(body.elements.map((e) => e.id)).toEqual(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7']);
    expect(body.elements[0]).toMatchObject({ text: 'Bread Worth Getting Up For', fontSize: 56 });
    const gone = await call(
      'GET',
      '/api/connected/wireframe?designId=design_wireframes&pageId=nope',
    );
    expect(gone.status).toBe(404);
  });

  it('lists a diagram tabs and a plan boards and fields for Cards', async () => {
    const tabs = await (
      await call('GET', '/api/connected/diagram-tabs?diagramId=dg_platform')
    ).json<{
      tabs: { name: string }[];
    }>();
    expect(tabs.tabs.map((t) => t.name)).toEqual([
      'System Overview',
      'Checkout Flow',
      'Data Model',
    ]);
    expect((await call('GET', '/api/connected/diagram-tabs?diagramId=a%20b')).status).toBe(400);
    const outline = await (
      await call('GET', '/api/connected/plan-cards?planId=plan_menu')
    ).json<{
      boards: { name: string }[];
      fields: { id: string }[];
    }>();
    expect(outline.boards.map((b) => b.name)).toEqual(['Spring Menu']);
    expect(outline.fields.map((f) => f.id)).toContain('f-price');
    expect(outline.fields.map((f) => f.id)).not.toContain('f-chef');
  });

  it('reads the new kinds', async () => {
    const read = async (source: unknown) =>
      (
        await (
          await call('POST', '/api/connected/read', { body: { source } })
        ).json<{
          content: Record<string, unknown>;
        }>()
      ).content;
    expect(
      (
        (await read({ kind: 'diagram', itemId: 'dg_platform', tabs: ['dg_checkout'] }))
          .tabs as unknown[]
      ).length,
    ).toBe(1);
    const cards = await read({ kind: 'cards', itemId: 'plan_menu', column: 'mains' });
    expect((cards.cards as unknown[]).length).toBe(3);
    const plain = await read({ kind: 'deck', itemId: 'deck_launch' });
    expect(JSON.stringify(plain)).not.toContain('notes');
    const featured = await read({ kind: 'deck', itemId: 'deck_launch', show: 'featured' });
    expect(JSON.stringify(featured)).toContain('notes');
    expect((await read({ kind: 'infographic', itemId: 'ig_year' })).kind).toBe('infographic');
  });

  it('answers only the mapped fields, of cards and of a sheet', async () => {
    const read = async (source: Record<string, unknown>) => {
      const body = { source: { kind: 'cards', itemId: 'plan_menu', show: 'menu', ...source } };
      return (await call('POST', '/api/connected/read', { body })).text();
    };
    const none = { badge: '', body: '', link: '' };
    const cards = await read({ slots: { ...none, title: 'title', price: 'f-price' } });
    expect(cards).toContain('Harbour Crab');
    const rows = await read({
      sheet: 'sheet_menu',
      slots: { ...none, title: 'm-dish', price: 'm-price' },
    });
    expect(rows).toContain('Harbour Crab');
    for (const text of [cards, rows]) {
      expect(text).toContain('£9.50');
      for (const secret of ['Lemon and dill', 'Dairy Free', '/api/images/', '£4.20', 'Cost to Us'])
        expect(text).not.toContain(secret);
      for (const person of ['Ada Moss', 'Sam Okafor', 'f-chef', 'assignee', 'createdBy', '@'])
        expect(text).not.toContain(person);
    }
  });

  it('lists the sheets with their columns and none of their values', async () => {
    const text = await (await call('GET', '/api/connected/plan-cards?planId=plan_menu')).text();
    const outline = JSON.parse(text) as {
      sheets: { name: string; columns: { label: string }[] }[];
    };
    expect(outline.sheets.map((s) => s.name)).toEqual(['Menu', 'Team', "What's On"]);
    expect(outline.sheets[1]!.columns.map((c) => c.label)).toEqual(['Name', 'Role', 'Photo']);
    for (const value of ['Harbour Crab', 'Ada Moss', '£']) expect(text).not.toContain(value);
  });

  it('serves a card picture only the plan cards show', async () => {
    const ok = await call('GET', '/api/connected/picture?plan=plan_menu&image=fx_rye');
    expect(ok.status).toBe(200);
    expect((await call('GET', '/api/connected/picture?plan=plan_menu&image=fx_baker')).status).toBe(
      404,
    );
    expect(
      (await call('GET', '/api/connected/picture?plan=plan_menu&image=fx_rye&tab=t')).status,
    ).toBe(400);
  });

  it('says why a read failed, with its status', async () => {
    const index = vi.fn(
      async () => new Response(JSON.stringify({ error: 'nope' }), { status: 404 }),
    );
    const env = {
      INDEX_ORIGIN: 'https://index.test',
      INDEX: { fetch: index },
    } as unknown as Env;
    const res = await call('POST', '/api/connected/read', {
      env,
      bearer: 'tok',
      body: { source: { kind: 'docs', itemId: 'kb', name: 'Help' } },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: 'no_access',
      message: "You can't open this knowledgebase any more.",
    });
    const asked = index.mock.calls[0] as unknown as [string, RequestInit];
    expect(asked[0]).toBe('https://binding/api/index/items/kb/grant');
    expect(new Headers(asked[1].headers).get('Authorization')).toBe('Bearer tok');
  });
});

describe('sourceOf', () => {
  it('keeps the bounds of a link', () => {
    expect(sourceOf({ kind: 'articles', itemId: 'f', folder: true })).toEqual({
      kind: 'articles',
      itemId: 'f',
      folder: true,
      name: '',
    });
    expect(
      sourceOf({ kind: 'design', itemId: 'd', tabId: 't', pages: Array(13).fill('p') }),
    ).toBeNull();
    expect(sourceOf({ kind: 'docs', itemId: '../etc' })).toBeNull();
    expect(sourceOf({ kind: 'diagram', itemId: 'd', tabs: [] })).toBeNull();
    expect(sourceOf({ kind: 'diagram', itemId: 'd', tabs: Array(13).fill('t') })).toBeNull();
    expect(
      sourceOf({ kind: 'cards', itemId: 'p', board: 'b', column: 'x'.repeat(101), hideDone: true }),
    ).toMatchObject({ kind: 'cards', itemId: 'p', board: 'b', hideDone: true, name: '' });
    expect(sourceOf({ kind: 'cards', itemId: 'p', column: 'x'.repeat(101) })).not.toHaveProperty(
      'column',
    );
    expect(
      sourceOf({ kind: 'cards', itemId: 'p', sheet: 's', where: 'c', is: 'x', board: 'b' }),
    ).toMatchObject({ sheet: 's', where: 'c', is: 'x' });
    expect(sourceOf({ kind: 'deck', itemId: 'k', show: 'featured' })).toEqual({
      kind: 'deck',
      itemId: 'k',
      featured: true,
      name: '',
    });
    expect(sourceOf({ kind: 'infographic', itemId: 'i' })).toEqual({
      kind: 'infographic',
      itemId: 'i',
      name: '',
    });
  });
});
