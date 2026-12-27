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
      'a.mmd': 'flowchart LR\n a --> b',
      'r.json': '{"replace":{"graph":{"nodes":[]},"theme":"ocean"}}',
    };
    const ctx = contextOf(fakeApi({ '/documents': route }), [], [], {
      readInput: async (p) => files[p]!,
    });
    const out = await documentCreate.run!(ctx, { name: 'Shop', file: 'a.mmd' });
    await documentCreate.run!(ctx, { name: 'Retro', tab: 'Board', template: 'kanban' });
    await documentCreate.run!(ctx, { name: 'Blank' });
    await documentCreate.run!(ctx, { name: 'R', file: 'r.json' });
    expect(seen.map((s) => s.body)).toEqual([
      {
        id: 'new-1',
        name: 'Shop',
        source: 'cli',
        tabs: [{ id: 'new-2', name: 'Shop', mermaid: 'flowchart LR\n a --> b' }],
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
        tabs: [{ id: 'new-8', name: 'R', graph: { nodes: [] }, theme: 'ocean' }],
      },
    ]);
    expect(documentCreate.text!(out)).toEqual([
      '+ document new-1 "Shop" · 1 tab · https://www.livediagram.app/document/new-1',
    ]);
    expect(documentCreate.quiet!(out)).toEqual(['new-1']);
  });

  it('says what the drawing leaves out of the graph given', async () => {
    const { route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ document: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    const notices: string[] = [];
    const ctx = contextOf(fakeApi({ '/documents': route }), [], [], {
      readInput: async () =>
        '{"nodes":[{"id":"a","label":"A","shape":"database"}],"edges":[{"from":"a","to":"ghost"}]}',
      notice: (line) => notices.push(line),
    });
    await documentCreate.run!(ctx, { name: 'Shop', file: 'g.json' });
    expect(notices).toEqual([
      'tab "Shop": 1 edge left out, naming no node or group: a → ghost',
      'tab "Shop": 1 node drawn as a square, the shape asked naming none: a asked "database" (use "cylinder")',
    ]);
  });

  it('creates a tab from a PlantUML file as the graph it reads, and refuses one with nothing to draw', async () => {
    const { seen, route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ document: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    const files: Record<string, string> = {
      'a.puml': '@startuml\nclass A\nA <|-- B\n@enduml',
      'e.puml': '@startuml\n@enduml',
    };
    const notices: string[] = [];
    const ctx = {
      ...contextOf(fakeApi({ '/documents': route }), [], [], { readInput: async (p) => files[p]! }),
      notice: (line: string) => notices.push(line),
    };
    await documentCreate.run!(ctx, { name: 'Classes', file: 'a.puml' });
    const tab = (seen[0]!.body as { tabs: { graph: { edges: unknown[] } }[] }).tabs[0]!;
    expect(tab.graph.edges).toEqual([{ from: 'B', to: 'A', head: 'triangle-hollow' }]);
    expect(notices).toEqual([]);
    expect(
      await documentCreate.run!(ctx, { name: 'E', file: 'e.puml' }).catch((e: unknown) => e),
    ).toMatchObject({ status: 400, message: 'e.puml: The PlantUML text holds no diagram.' });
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
      '+ document abcdef12 "X" · 2 tabs · https://www.livediagram.app/document/abcdef1234',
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

describe('document create with a look, a layout and several tabs', () => {
  function creating(files: Record<string, string>) {
    const { seen, route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ document: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    const ctx = contextOf(fakeApi({ '/documents': route }), [], [], {
      readInput: async (p) => {
        if (!(p in files)) throw new Error(`no ${p}`);
        return files[p]!;
      },
    });
    const tabsOf = () => (seen.at(-1)!.body as { tabs: Record<string, unknown>[] }).tabs;
    return { ctx, tabsOf };
  }
  const box = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 120, height: 60 };

  it("honours a replace file's theme, layout and name, the flags winning", async () => {
    const { ctx, tabsOf } = creating({
      'r.json': JSON.stringify({
        replace: { elements: [box], layout: 'preserve', theme: 'ocean', name: 'Boxes' },
      }),
      'g.json': JSON.stringify({ replace: { graph: { nodes: [], edges: [] }, theme: 'ocean' } }),
    });
    await documentCreate.run!(ctx, documentCreate.input.parse({ name: 'R', file: 'r.json' }));
    // Elements asked to be laid out or dressed are compiled here, as a replace compiles them.
    expect(tabsOf()[0]).toMatchObject({ id: 'new-2', name: 'Boxes', theme: 'ocean' });
    expect(tabsOf()[0]).not.toHaveProperty('layout');
    await documentCreate.run!(
      ctx,
      documentCreate.input.parse({ name: 'G', file: 'g.json', theme: 'forest', finish: 'sketch' }),
    );
    expect(tabsOf()).toEqual([
      {
        id: 'new-4',
        name: 'G',
        graph: { nodes: [], edges: [] },
        theme: 'forest',
        finish: 'sketch',
      },
    ]);
  });

  it('makes several tabs from --tabs, each its own theme, names filled in, a look picked for auto', async () => {
    const { ctx, tabsOf } = creating({
      'tabs.json': JSON.stringify({
        tabs: [
          { name: 'Stack', graph: { style: 'c4', nodes: [{ id: 'a', label: 'API' }], edges: [] } },
          { template: 'swot' },
          { mermaid: 'flowchart LR\n a --> b', theme: 'ocean' },
          { elements: [box] },
        ],
      }),
      'list.json': JSON.stringify([{ template: 'blank' }]),
    });
    await documentCreate.run!(
      ctx,
      documentCreate.input.parse({ name: 'Map', tabs: 'tabs.json', style: 'auto' }),
    );
    const tabs = tabsOf();
    expect(tabs.map((t) => [t.name, t.theme])).toEqual([
      ['Stack', 'steel'],
      ['SWOT', undefined],
      ['Tab 3', 'ocean'],
      ['Tab 4', 'steel'],
    ]);
    expect(tabs[3]).toHaveProperty('elements');
    expect(ctx.notices).toEqual([expect.stringMatching(/^look: architecture /)]);
    await documentCreate.run!(ctx, documentCreate.input.parse({ name: 'L', tabs: 'list.json' }));
    expect(tabsOf()).toEqual([{ id: expect.any(String), name: 'Tab 1', template: 'blank' }]);
  });

  it('refuses --tabs beside a single tab, a file that is no JSON or no tabs, and a tab with two sources', async () => {
    const { ctx } = creating({
      'bad.txt': 'flowchart LR',
      'none.json': '{"tabs":[]}',
      'typo.json': '[{"name":"A","tempalte":"swot"}]',
      'two.json': JSON.stringify([
        { graph: { nodes: [{ id: 'a', label: 'A' }], edges: [] }, template: 'swot' },
      ]),
    });
    const refusal = (input: Record<string, unknown>) =>
      documentCreate.run!(ctx, documentCreate.input.parse({ name: 'S', ...input })).catch(
        (e: unknown) => e,
      );
    expect(await refusal({ tabs: 'none.json', template: 'kanban' })).toMatchObject({
      code: 'usage',
      message: 'give --tabs, or --tab with -f or --template, not both',
    });
    expect(await refusal({ tabs: 'x.json', file: 'a' })).toMatchObject({ code: 'usage' });
    expect(await refusal({ tabs: 'x.json', tab: 'a' })).toMatchObject({ code: 'usage' });
    expect(await refusal({ tabs: 'bad.txt' })).toMatchObject({ message: 'bad.txt is not JSON' });
    expect(await refusal({ tabs: '-' })).toMatchObject({ message: 'stdin is not JSON' });
    expect(await refusal({ tabs: 'none.json' })).toMatchObject({
      code: 'invalid_value',
      message: 'none.json holds no tabs create can make',
      lines: [expect.stringMatching(/^tabs: /)],
    });
    expect(await refusal({ tabs: 'typo.json' })).toMatchObject({
      message: expect.stringMatching(/^typo\.json: tab 1: unknown key "tempalte"; a tab takes /),
    });
    expect(await refusal({ tabs: 'two.json' })).toMatchObject({
      message: 'tab 1: give one of graph, mermaid, elements or template',
    });
    expect(await refusal({ style: 'nope' })).toMatchObject({ code: 'invalid_value' });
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
      text: 'https://www.livediagram.app/document/shared?s=abc',
      url: 'https://www.livediagram.app/document/shared?s=abc',
      role: 'edit',
      expiresAt: null,
    });
    expect(documentShare.text!(out)).toEqual([out.url]);
    expect(documentShare.quiet!(out)).toEqual([out.url]);
  });

  it('sends Require Sign In and email domains only when asked', async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'view', expiresAt: null } }),
    );
    await documentShare.run!(
      contextOf(api),
      documentShare.input.parse({
        doc: 'Auth flow',
        role: 'view',
        requireSignIn: true,
        domains: 'example.com',
      }),
    );
    expect(seen[0]!.body).toEqual({
      role: 'view',
      expiry: 'never',
      requireSignIn: true,
      domains: 'example.com',
    });
    await documentShare.run!(
      contextOf(api),
      documentShare.input.parse({ doc: 'Auth flow', role: 'view' }),
    );
    expect(seen[1]!.body).toEqual({ role: 'view', expiry: 'never' });
  });

  // docs/specs/015-api/blueprints/cli.md: `document share` takes share_document's values and defaults.
  it('makes a participate link by default, as share_document does', async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'participate', expiresAt: null } }),
    );
    await documentShare.run!(contextOf(api), documentShare.input.parse({ doc: 'Auth flow' }));
    expect(seen[0]).toMatchObject({ body: { role: 'participate', expiry: 'never' } });
    expect(documentShare.description).toContain('participate (default)');
  });

  it('moves a document to the Trash, naming how to restore it; a refusal throws', async () => {
    const { seen, api } = docRoutes(() => undefined);
    const out = await documentRm.run!(contextOf(api), { doc: 'Auth flow' });
    expect(seen).toEqual([{ method: 'DELETE', path: `/documents/${DOC_A}`, body: undefined }]);
    expect(out.text).toBe(
      `- document aaaa1111 "Auth flow" · in the Trash for 30 days · restore: livediagram document restore ${DOC_A}`,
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
    ).toMatchObject({ code: 'not_found', message: 'nothing in the Trash matches "nope"' });
    expect(documentRestore.quiet!({ id: 'x', text: '' })).toEqual(['x']);
  });
});

describe('tab add, rename and rm', () => {
  it('adds a tab as a replace changeset on a new id, based on revision 0', async () => {
    const { seen, route } = recorder(() =>
      Response.json(
        written(
          `+ n1  square "A"\nrev 0→1 · cs_1 · lint clean · revert: livediagram changeset revert ${DOC_A} cs_1`,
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
      `+ tab new-1 "Board"\n+ n1  square "A"\nrev 0→1 · cs_1 · lint clean · undo: livediagram tab rm ${DOC_A} new-1`,
    ]);
    expect(tabAdd.quiet!(out)).toEqual(['cs_1']);
    expect(tabAdd.quiet!({ ...out, changeset: null })).toEqual([]);
  });

  it('dresses a new tab in the look asked and lays it out, a template only in a named look', async () => {
    const { seen, route } = recorder(() => Response.json(written('rev 0→1')));
    const files: Record<string, string> = {
      'g.json': '{"nodes":[{"id":"a","label":"A"}],"edges":[]}',
    };
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}/tabs/new-1/changesets`]: route,
      [`/documents/${DOC_A}/tabs/new-2/changesets`]: route,
    });
    const ctx = contextOf(api, [], [], { readInput: async (p) => files[p]! });
    await tabAdd.run!(
      ctx,
      tabAdd.input.parse({
        doc: 'Auth flow',
        name: 'Flow',
        file: 'g.json',
        style: 'process',
        font: 'inter',
        layout: 'auto',
      }),
    );
    expect((seen[0]!.body as { replace: unknown }).replace).toMatchObject({
      graph: { nodes: [{ id: 'a' }] },
      layout: 'auto',
      font: 'inter',
      name: 'Flow',
    });
    await tabAdd.run!(
      ctx,
      tabAdd.input.parse({ doc: 'Auth flow', name: 'Board', template: 'kanban', style: 'auto' }),
    );
    expect((seen[1]!.body as { replace: unknown }).replace).toEqual({
      template: 'kanban',
      name: 'Board',
    });
  });

  it('takes the document’s theme when none is named, and not when a look is', async () => {
    const { seen, route } = recorder(() => Response.json(written('rev 0→1')));
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}/tabs/tab-two-0000`]: { tab: { theme: 'forest' } },
      [`/documents/${DOC_A}/tabs/new-1/changesets`]: route,
      [`/documents/${DOC_A}/tabs/new-2/changesets`]: route,
    });
    const ctx = contextOf(api);
    await tabAdd.run!(ctx, tabAdd.input.parse({ doc: 'Auth flow', name: 'Plain' }));
    expect((seen[0]!.body as { replace: unknown }).replace).toMatchObject({ theme: 'forest' });
    await tabAdd.run!(ctx, tabAdd.input.parse({ doc: 'Auth flow', name: 'Own', theme: 'ocean' }));
    expect((seen[1]!.body as { replace: unknown }).replace).toMatchObject({ theme: 'ocean' });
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
