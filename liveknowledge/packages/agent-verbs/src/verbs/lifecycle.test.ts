import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import {
  documentCreate,
  documentRename,
  documentRestore,
  documentRm,
  documentShare,
  tabAdd,
  tabRename,
  tabRm,
} from './lifecycle';

// Records each request's method, path and body, answering from `answer`.
function recorder(answer: (path: string, method: string, body: unknown) => Response | undefined) {
  const seen: { method: string; path: string; body: unknown }[] = [];
  const route = async (request: Request) => {
    const url = new URL(request.url);
    const path = `${url.pathname.replace(/^\/api/, '')}${url.search}`;
    const text = await request.text();
    const body: unknown = text ? JSON.parse(text) : undefined;
    seen.push({ method: request.method, path, body });
    return answer(path, request.method, body) ?? new Response(null, { status: 204 });
  };
  return { seen, route };
}

const written = (text: string) => ({
  dryRun: false,
  changeset: { id: 'cs_1', tabId: 'x', rev: 1, previousRev: 0, rebasedOver: 0 },
  results: [],
  text,
  warnings: [],
  lint: null,
});

describe('document create', () => {
  it("creates one tab from a file, a template or nothing, marked as the CLI's", async () => {
    const { seen, route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ document: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    const files: Record<string, string> = {
      'a.json': '[{"id":"a","type":"text"}]',
      'r.json': '{"replace":{"elements":[],"theme":"ocean"}}',
    };
    const ctx = contextOf(fakeApi({ '/documents': route }), [], [], {
      readInput: async (p) => files[p]!,
    });
    const out = await documentCreate.run!(ctx, { name: 'Shop', file: 'a.json' });
    await documentCreate.run!(ctx, { name: 'Retro', tab: 'Board', template: 'kanban' });
    await documentCreate.run!(ctx, { name: 'Blank' });
    await documentCreate.run!(ctx, { name: 'R', file: 'r.json' });
    expect(seen.map((s) => s.body)).toEqual([
      {
        id: 'new-1',
        name: 'Shop',
        source: 'cli',
        tabs: [{ id: 'new-2', name: 'Shop', elements: [{ id: 'a', type: 'text' }] }],
      },
      {
        id: 'new-3',
        name: 'Retro',
        source: 'cli',
        tabs: [{ id: 'new-4', name: 'Board', template: 'kanban' }],
      },
      {
        id: 'new-5',
        name: 'Blank',
        source: 'cli',
        tabs: [{ id: 'new-6', name: 'Blank', elements: [] }],
      },
      {
        id: 'new-7',
        name: 'R',
        source: 'cli',
        tabs: [{ id: 'new-8', name: 'R', elements: [] }],
      },
    ]);
    expect(documentCreate.text!(out)).toEqual([
      '+ document new-1 "Shop" · 1 tab · https://liveknowledge.app/document/new-1',
    ]);
    expect(documentCreate.quiet!(out)).toEqual(['new-1']);
  });

  it('says how many tabs landed', async () => {
    const api = fakeApi({
      '/documents': () =>
        Response.json(
          { document: { id: 'abcdef1234', name: 'X', tabs: [{}, {}] } },
          { status: 201 },
        ),
    });
    expect((await documentCreate.run!(contextOf(api), { name: 'X' })).text).toBe(
      '+ document abcdef12 "X" · 2 tabs · https://liveknowledge.app/document/abcdef1234',
    );
  });

  it('refuses edit operations, an unknown file, and both a file and a template', async () => {
    const files: Record<string, string> = { 'ops.txt': 'rm n1', 'x.json': '{"a":1}' };
    const ctx = contextOf(fakeApi({}), [], [], { readInput: async (p) => files[p]! });
    expect(
      await documentCreate.run!(ctx, { name: 'S', file: 'ops.txt' }).catch((e: unknown) => e),
    ).toMatchObject({
      status: 400,
      message: 'ops.txt holds edit operations, which change a tab that exists',
    });
    expect(
      await documentCreate.run!(ctx, { name: 'S', file: '-' }).catch((e: unknown) => e),
    ).toBeDefined();
    expect(
      await documentCreate.run!(ctx, { name: 'S', file: 'x.json' }).catch((e: unknown) => e),
    ).toMatchObject({ code: 'unknown_source', message: "can't tell what x.json holds" });
    expect(
      await documentCreate.run!(ctx, { name: 'S', file: 'x.json', template: 'kanban' }).catch(
        (e: unknown) => e,
      ),
    ).toMatchObject({ message: 'give -f or --template, not both' });
    const stdin = contextOf(fakeApi({}), [], [], { readInput: async () => 'rm n1' });
    expect(
      await documentCreate.run!(stdin, { name: 'S', file: '-' }).catch((e: unknown) => e),
    ).toMatchObject({ message: 'stdin holds edit operations, which change a tab that exists' });
  });
});

describe('document create --pages', () => {
  const answering = () =>
    recorder((path, _, body) =>
      path === '/documents'
        ? Response.json(
            { document: { id: (body as { id: string }).id, name: 'Handbook', tabs: [] } },
            { status: 201 },
          )
        : Response.json({ page: { tab: 'x', title: 'x', rev: 1 } }, { status: 201 }),
    );
  // A title twice: links and parents name the first page of it.
  const pagesJson = JSON.stringify([
    { title: 'Start', markdown: 'See [[Deploys]].' },
    { title: 'Deploys', parent: 'start' },
    { title: 'start', parent: 'Start' },
  ]);

  it('makes the knowledgebase, then each page with its parent and every page’s id', async () => {
    const { seen, route } = answering();
    const api = fakeApi({ '/documents': route, '/documents/new-1/pages': route });
    const ctx = contextOf(api, [], [], { readInput: async () => pagesJson });
    const out = await documentCreate.run!(ctx, { name: 'Handbook', pages: '-', markUsed: false });
    const pageIds = { Start: 'new-2', Deploys: 'new-3', start: 'new-2' };
    expect(seen.map((s) => s.body)).toEqual([
      {
        id: 'new-1',
        name: 'Handbook',
        source: 'cli',
        intent: { mode: expect.any(String) },
        tabs: [],
        markUsed: false,
      },
      { id: 'new-2', title: 'Start', markdown: 'See [[Deploys]].', pageIds },
      { id: 'new-3', title: 'Deploys', parent: 'new-2', pageIds },
      { id: 'new-4', title: 'start', parent: 'new-2', pageIds },
    ]);
    expect(out.text).toBe(
      '+ document new-1 "Handbook" · 3 pages · https://liveknowledge.app/document/new-1',
    );
    // One page, said in the singular; without --no-mark-used no markUsed is sent.
    const one = answering();
    const single = await documentCreate.run!(
      contextOf(fakeApi({ '/documents': one.route, '/documents/new-1/pages': one.route }), [], [], {
        readInput: async () => '[{"title":"Only"}]',
      }),
      { name: 'Handbook', pages: 'p.json' },
    );
    expect(single.text).toContain(' · 1 page · ');
    expect(one.seen[0]!.body).not.toHaveProperty('markUsed');
    // --ai-editing with --pages carries the level on the create (ai-editing.md "Who sets it").
    const leveled = answering();
    await documentCreate.run!(
      contextOf(
        fakeApi({ '/documents': leveled.route, '/documents/new-1/pages': leveled.route }),
        [],
        [],
        { readInput: async () => '[{"title":"Only"}]' },
      ),
      { name: 'Handbook', pages: 'p.json', aiEditing: 'any' },
    );
    expect(leveled.seen[0]!.body).toMatchObject({ knowledgeSettings: { aiEditing: 'any' } });
  });

  it('puts each page’s labels on it by name, as create_document does', async () => {
    const { seen, route } = answering();
    const api = fakeApi({
      '/documents': route,
      '/documents/new-1/pages': route,
      '/documents/new-1/pages/new-2/labels': route,
    });
    const ctx = contextOf(api, [], [], {
      readInput: async () => '[{"title":"Soup","labels":["Dinner","Vegan"]},{"title":"Cake"}]',
    });
    await documentCreate.run!(ctx, { name: 'Recipes', pages: 'p.json' });
    expect(seen.map((s) => `${s.method} ${s.path}`)).toEqual([
      'POST /documents',
      'POST /documents/new-1/pages',
      'PUT /documents/new-1/pages/new-2/labels',
      'POST /documents/new-1/pages',
    ]);
    expect(seen[2]!.body).toEqual({ add: ['Dinner', 'Vegan'] });
  });

  it('sends --no-mark-used with a one-tab create too', async () => {
    const { seen, route } = answering();
    await documentCreate.run!(contextOf(fakeApi({ '/documents': route })), {
      name: 'B',
      markUsed: false,
    });
    expect(seen[0]!.body).toMatchObject({ markUsed: false });
  });

  it('refuses a file it cannot use before writing anything', async () => {
    const files: Record<string, string> = {
      'bad.json': 'not json',
      'empty.json': '[]',
      'orphan.json': '[{"title":"A","parent":"B"}]',
      'many.json': JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ title: `P${i}` }))),
      'ok.json': '[{"title":"A"}]',
    };
    const api = fakeApi({});
    const ctx = contextOf(api, [], [], { readInput: async (p) => files[p]! });
    const refused = (input: Parameters<NonNullable<typeof documentCreate.run>>[1]) =>
      documentCreate.run!(ctx, input).catch((e: unknown) => e);
    expect(await refused({ name: 'H', pages: 'bad.json' })).toMatchObject({
      code: 'usage',
      message: expect.stringContaining('bad.json is not JSON'),
    });
    expect(await refused({ name: 'H', pages: 'empty.json' })).toMatchObject({
      message: expect.stringMatching(/^empty\.json: /),
    });
    expect(await refused({ name: 'H', pages: 'many.json' })).toMatchObject({
      message: expect.stringMatching(/^many\.json: /),
    });
    expect(await refused({ name: 'H', pages: 'orphan.json' })).toMatchObject({
      message: 'page "A": no earlier page is titled "B"; put a parent before the pages under it',
    });
    for (const extra of [{ file: 'a.json' }, { template: 'kanban' }, { tab: 'T' }])
      expect(await refused({ name: 'H', pages: 'ok.json', ...extra })).toMatchObject({
        message: '--pages makes every page: give it without -f, --template or --tab',
      });
    const stdin = contextOf(api, [], [], { readInput: async () => '[{}]' });
    expect(
      await documentCreate.run!(stdin, { name: 'H', pages: '-' }).catch((e: unknown) => e),
    ).toMatchObject({ message: expect.stringMatching(/^stdin\[0\]\[title\]: /) });
    expect(api.calls).toEqual([]);
  });

  it('takes the knowledgebase to the Trash when the api refuses a page', async () => {
    for (const [answer, words] of [
      [Response.json({ error: 'too_large', message: 'Too long.' }, { status: 400 }), 'Too long.'],
      [new Response('nope', { status: 400 }), 'HTTP 400'],
      [Response.json({ error: 'x', message: 5 }, { status: 422 }), 'x'],
    ] as const) {
      const made = answering();
      const api = fakeApi({
        '/documents': made.route,
        '/documents/new-1/pages': () => answer.clone(),
        '/documents/new-1': made.route,
      });
      const ctx = contextOf(api, [], [], { readInput: async () => '[{"title":"A"}]' });
      expect(
        await documentCreate.run!(ctx, { name: 'H', pages: 'p.json' }).catch((e: unknown) => e),
      ).toMatchObject({
        message: `page "A" was refused (${words}); the new knowledgebase went to the Trash`,
      });
      expect(made.seen.at(-1)).toMatchObject({ method: 'DELETE', path: '/documents/new-1' });
    }
    // Anything but the api's refusal is thrown as it is.
    const api = fakeApi({
      '/documents': answering().route,
      '/documents/new-1/pages': () => {
        throw new TypeError('offline');
      },
    });
    const ctx = contextOf(api, [], [], { readInput: async () => '[{"title":"A"}]' });
    await expect(documentCreate.run!(ctx, { name: 'H', pages: 'p.json' })).rejects.toThrow(
      'offline',
    );
  });
});

describe('document rename, share, rm and restore', () => {
  const docRoutes = (answer: Parameters<typeof recorder>[0]) => {
    const r = recorder(answer);
    return {
      ...r,
      api: fakeApi({
        ...library,
        [`/documents/${DOC_A}`]: (req: Request) =>
          req.method === 'GET' ? Response.json(tabsOfA[`/documents/${DOC_A}`]) : r.route(req),
        [`/documents/${DOC_A}/share`]: r.route,
        '/trash': r.route,
        [`/trash/${DOC_A}/restore`]: r.route,
        '/trash/cccc0000-0000/restore': r.route,
      }),
    };
  };

  it('renames through the document route', async () => {
    const { seen, api } = docRoutes(() => Response.json({ document: { name: 'Sign-in' } }));
    const out = await documentRename.run!(contextOf(api), { doc: 'Auth flow', name: 'Sign-in' });
    expect(seen).toEqual([
      { method: 'PUT', path: `/documents/${DOC_A}`, body: { name: 'Sign-in' } },
    ]);
    expect(documentRename.text!(out)).toEqual(['~ document aaaa1111 "Auth flow"→"Sign-in"']);
    expect(documentRename.quiet!(out)).toEqual([DOC_A]);
  });

  // share_document's default (docs/specs/015-api/mcp-server.md §4.8): Participant, never a silent edit.
  it('shares as participate unless a role is named', async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'participate', expiresAt: null } }),
    );
    await documentShare.run!(contextOf(api), documentShare.input.parse({ doc: 'Auth flow' }));
    expect(seen[0]).toMatchObject({ body: { role: 'participate', expiry: 'never' } });
  });

  it("makes a share link on the profile's host", async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'edit', expiresAt: null } }),
    );
    const out = await documentShare.run!(
      contextOf(api),
      documentShare.input.parse({ doc: 'Auth flow', role: 'edit' }),
    );
    expect(seen[0]).toMatchObject({ method: 'POST', body: { role: 'edit', expiry: 'never' } });
    expect(out).toEqual({
      text: 'https://liveknowledge.app/document/shared?s=abc',
      url: 'https://liveknowledge.app/document/shared?s=abc',
      role: 'edit',
      expiresAt: null,
    });
    expect(documentShare.text!(out)).toEqual([out.url]);
    expect(documentShare.quiet!(out)).toEqual([out.url]);
  });

  it('moves a document to the Trash, naming how to restore it; a refusal throws', async () => {
    const { seen, api } = docRoutes(() => undefined);
    const out = await documentRm.run!(contextOf(api), { doc: 'Auth flow' });
    expect(seen).toEqual([{ method: 'DELETE', path: `/documents/${DOC_A}`, body: undefined }]);
    expect(out.text).toBe(
      `- document aaaa1111 "Auth flow" · in the Trash for 30 days · restore: liveknowledge document restore ${DOC_A}`,
    );
    const refused = docRoutes(() => Response.json({ error: 'forbidden' }, { status: 403 }));
    await expect(
      documentRm.run!(contextOf(refused.api), { doc: 'Auth flow' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('restores from the Trash by name, id or prefix, refusing none and several', async () => {
    const trash = [
      { id: DOC_A, name: 'Old', teamId: null, teamName: null },
      { id: 'aaaa9999-0000', name: 'Old', teamId: 't', teamName: 'Design' },
      { id: 'cccc0000-0000', name: 'Other', teamId: null, teamName: null },
    ];
    const { seen, api } = docRoutes((path) =>
      path === '/trash' ? Response.json({ trash }) : Response.json({ document: {} }),
    );
    expect((await documentRestore.run!(contextOf(api), { doc: 'cccc' })).text).toBe(
      '+ document cccc0000 "Other" restored',
    );
    expect(seen.at(-1)).toMatchObject({ method: 'POST', path: '/trash/cccc0000-0000/restore' });
    expect((await documentRestore.run!(contextOf(api), { doc: DOC_A })).id).toBe(DOC_A);
    expect(
      await documentRestore.run!(contextOf(api), { doc: 'old' }).catch((e: unknown) => e),
    ).toMatchObject({
      status: 404,
      code: 'ambiguous',
      lines: ['aaaa1  "Old"  personal', 'aaaa9  "Old"  Design'],
    });
    expect(
      await documentRestore.run!(contextOf(api), { doc: 'nope' }).catch((e: unknown) => e),
    ).toMatchObject({
      code: 'not_found',
      message: 'nothing in the Trash matches "nope"',
      hint: 'liveknowledge document ls --trash',
    });
    expect(documentRestore.quiet!({ id: 'x', text: '' })).toEqual(['x']);
  });
});

describe('tab add, rename and rm', () => {
  it('adds a tab as a replace changeset on a new id, based on revision 0', async () => {
    const { seen, route } = recorder(() =>
      Response.json(
        written(
          `+ n1  square "A"\nrev 0→1 · cs_1 · lint clean · revert: liveknowledge changeset revert ${DOC_A} cs_1`,
        ),
      ),
    );
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}/tabs/new-1/changesets`]: route,
    });
    const out = await tabAdd.run!(
      contextOf(api),
      tabAdd.input.parse({ doc: 'Auth flow', name: 'Board', template: 'kanban', summary: 'Board' }),
    );
    expect(seen[0]!.body).toEqual({
      replace: { template: 'kanban', name: 'Board' },
      base: { rev: 0 },
      summary: 'Board',
    });
    // Named first, and undone by tab rm: a revert would take its elements and leave the tab.
    expect(tabAdd.text!(out)).toEqual([
      `+ tab new-1 "Board"\n+ n1  square "A"\nrev 0→1 · cs_1 · lint clean · undo: liveknowledge tab rm ${DOC_A} new-1`,
    ]);
    expect(tabAdd.quiet!(out)).toEqual(['cs_1']);
    expect(tabAdd.quiet!({ ...out, changeset: null })).toEqual([]);
  });

  it('renames through the name route and deletes through the tab route', async () => {
    const { seen, route } = recorder((_, method) =>
      method === 'PUT' ? Response.json({ tab: { name: 'Summary' } }) : undefined,
    );
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}/tabs/tab-one-0000/name`]: route,
      [`/documents/${DOC_A}/tabs/tab-two-0000`]: route,
    });
    const renamed = await tabRename.run!(contextOf(api), {
      doc: 'Auth flow',
      tab: 'Overview',
      name: 'Summary',
    });
    expect(tabRename.text!(renamed)).toEqual(['~ tab tab-one-0000 "Overview"→"Summary"']);
    const removed = await tabRm.run!(contextOf(api), { doc: 'Auth flow', tab: 'Details' });
    expect(tabRm.text!(removed)).toEqual(['- tab tab-two-0000 "Details"']);
    expect(tabRm.quiet!(removed)).toEqual(['tab-two-0000']);
    expect(seen.map((s) => `${s.method} ${s.path}`)).toEqual([
      `PUT /documents/${DOC_A}/tabs/tab-one-0000/name`,
      `DELETE /documents/${DOC_A}/tabs/tab-two-0000`,
    ]);
  });
});
