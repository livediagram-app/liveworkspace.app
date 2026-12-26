import { isValidTab } from '@livedocuments/document';
import { applyReplace } from '@livedocuments/edit-operations';
import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { documentCreate, documentRestore, documentShare, tabAdd } from './lifecycle';

// What create_document and add_tab take beyond a source (docs/specs/015-api/cli.md "Commands"): several tabs, a look,
// a layout, elements beside a template, and the creation intent.
type Seen = { method: string; path: string; body: unknown };

function setUp(
  files: Record<string, string> = {},
  answers: {
    pages?: (r: Request) => Response;
    changesets?: (r: Request) => Response;
  } = {},
) {
  const seen: Seen[] = [];
  const record = async (r: Request) => {
    const text = await r.text();
    seen.push({
      method: r.method,
      path: new URL(r.url).pathname.replace(/^\/api/, ''),
      body: text ? JSON.parse(text) : undefined,
    });
  };
  const routes: Record<string, unknown> = {
    ...library,
    ...tabsOfA,
    '/documents': async (r: Request) => {
      const b = (await r.clone().json()) as { id: string; name: string; tabs: unknown[] };
      await record(r);
      return Response.json({ document: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    },
  };
  // The new document's tabs (new-2 ...), read and changed after the create.
  for (const tab of ['new-2', 'new-3', 'new-4']) {
    const path = `/documents/new-1/tabs/${tab}`;
    routes[path] = { tab: { id: tab, name: `T ${tab}`, rev: 1, elements: [] } };
    routes[`${path}/pages`] = async (r: Request) => {
      await record(r);
      return (
        answers.pages?.(r) ??
        Response.json({
          tab: { id: tab, rev: 2 },
          lines: ['Restyled the tab.'],
          pages: [],
          articles: [],
          changesetId: null,
        })
      );
    };
    routes[`${path}/changesets`] = async (r: Request) => {
      await record(r);
      return answers.changesets?.(r) ?? Response.json(written);
    };
  }
  const ctx = contextOf(fakeApi(routes), [], [], { readInput: async (p) => files[p]! });
  return { ctx, seen };
}

const written = {
  dryRun: false,
  changeset: { id: 'cs_1', tabId: 'x', rev: 2, previousRev: 1, rebasedOver: 0 },
  results: [],
  text: '+ n1  text "Hi"\nrev 1→2 · cs_1 · lint clean · revert: livedocuments changeset revert x cs_1',
  warnings: [],
  lint: null,
};

const create = (ctx: ReturnType<typeof setUp>['ctx'], input: Record<string, unknown>) =>
  documentCreate.run!(ctx, documentCreate.input.parse(input));

describe('document create, as create_document makes one', () => {
  it('makes several tabs from --tabs, each in its theme, laid out, then gives each the look asked', async () => {
    const tabs = JSON.stringify([
      { name: 'Deck', template: 'slide-deck' },
      { elements: [{ id: 'a', type: 'text', label: 'Hi' }], theme: 'ocean' },
      { template: 'not-a-template' },
    ]);
    const { ctx, seen } = setUp({ 'tabs.json': tabs });
    const out = await create(ctx, {
      name: 'Launch',
      tabs: 'tabs.json',
      theme: 'forest',
      layout: 'auto',
      style: 'editorial',
      font: 'inter',
      finish: 'sketch',
      design: 'aurora',
    });
    const [made, ...looks] = seen;
    expect(made!.body).toMatchObject({
      id: 'new-1',
      name: 'Launch',
      source: 'cli',
      intent: { mode: 'pages' },
      tabs: [
        { id: 'new-2', name: 'Deck', template: 'slide-deck', theme: 'forest' },
        expect.objectContaining({ id: 'new-3', name: 'Tab 2', theme: 'ocean' }),
        { id: 'new-4', name: 'Tab 3', template: 'not-a-template', theme: 'forest' },
      ],
    });
    const style = {
      op: 'tab_style',
      style: 'editorial',
      font: 'inter',
      finish: 'sketch',
      theme: 'forest',
    };
    expect(looks.map((l) => l.body)).toEqual([
      { pages: [style, { op: 'tab_design', design: { id: 'aurora' } }] },
      { pages: [style, { op: 'tab_design', design: { id: 'aurora' } }] },
      { pages: [style, { op: 'tab_design', design: { id: 'aurora' } }] },
    ]);
    expect(documentCreate.text!(out)[0]).toBe(
      [
        '+ document new-1 "Launch" · 3 tabs · https://livedocuments.app/document/new-1',
        '~ Deck: Restyled the tab.',
        '~ Tab 2: Restyled the tab.',
        '~ Tab 3: Restyled the tab.',
      ].join('\n'),
    );
  });

  it('makes the tab `tab add` makes of the same file, its near misses put right', async () => {
    const file = [
      {
        id: 'a',
        type: 'shape',
        shape: 'rectangle',
        label: 'A',
        x: 0,
        y: 0,
        width: 120,
        height: 60,
      },
      {
        id: 'b',
        type: 'shape',
        shape: 'code-block',
        codeLanguage: 'klingon',
        label: 'x',
        x: 300,
        y: 200,
        width: 200,
        height: 100,
      },
      {
        id: 'c',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
        to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
      },
    ];
    const { ctx, seen } = setUp({ 'a.json': JSON.stringify(file) });
    await create(ctx, { name: 'A', file: 'a.json' });
    const [tab] = (seen[0]!.body as { tabs: { id: string; elements: unknown[] }[] }).tabs;
    const added = applyReplace(null, { elements: file }, { tabId: tab!.id, name: 'A' });
    if ('errors' in added) throw new Error('tab add refused it');
    expect(isValidTab(tab)).toBe(true);
    expect(tab!.elements).toEqual(added.tab.elements);
  });

  it('honours a file’s layout, a template’s own tab name, and a design or font alone', async () => {
    const { ctx, seen } = setUp({
      'a.json': '{"replace":{"elements":[{"id":"a","type":"text"}],"layout":"preserve"}}',
    });
    await create(ctx, { name: 'A', file: 'a.json', design: 'auto' });
    expect(seen[0]!.body).toMatchObject({
      tabs: [expect.objectContaining({ id: 'new-2', name: 'A', theme: 'brand' })],
    });
    expect(seen[1]!.body).toEqual({ pages: [{ op: 'tab_design', design: 'auto' }] });
    const fonts = setUp();
    await create(fonts.ctx, { name: 'B', template: 'slide-deck', font: 'inter', theme: 'ocean' });
    expect(fonts.seen[0]!.body).toMatchObject({
      tabs: [{ id: 'new-2', name: 'B', template: 'slide-deck', theme: 'ocean' }],
    });
    // A theme alone was given as the tab was made; beside a font only, it is not sent again.
    expect(fonts.seen[1]!.body).toEqual({ pages: [{ op: 'tab_style', font: 'inter' }] });
    const named = setUp({ 't.json': '[{"template":"slide-deck"},{"name":"Empty"}]' });
    await create(named.ctx, { name: 'C', tabs: 't.json' });
    // The template's own first tab name, as create_document names it (Tab 1 for a template with none).
    expect((named.seen[0]!.body as { tabs: { name: string }[] }).tabs[0]!.name).toBe('Tab 1');
    expect((named.seen[0]!.body as { tabs: unknown[] }).tabs[1]).toEqual({
      id: 'new-3',
      name: 'Empty',
      elements: [],
    });
    expect(named.seen).toHaveLength(1);
  });

  it('adds a file’s elements to the tab a template builds, on the revision it was made at', async () => {
    const { ctx, seen } = setUp({ 'a.json': '[{"id":"a","type":"text","label":"Hi"}]' });
    await create(ctx, { name: 'Deck', file: 'a.json', template: 'slide-deck' });
    expect(seen.map((s) => `${s.method} ${s.path}`)).toEqual([
      'POST /documents',
      'POST /documents/new-1/tabs/new-2/changesets',
    ]);
    expect(seen[0]!.body).toMatchObject({ tabs: [{ id: 'new-2', template: 'slide-deck' }] });
    expect(seen[1]!.body).toEqual({
      operations: [{ op: 'add', element: { id: 'a', type: 'text', label: 'Hi' } }],
      base: { rev: 1 },
    });
  });

  it('refuses a bad style, font, theme or --tabs before anything is made', async () => {
    const files = {
      'bad.json': 'nope',
      'none.json': '[]',
      'shape.json': '[{"elements":"x"}]',
      'typo.json': '[{"name":"A","tempalte":"slide-deck"}]',
      'nums.json': '[1,2]',
    };
    const { ctx, seen } = setUp(files);
    const refused = (input: Record<string, unknown>) =>
      create(ctx, { name: 'X', ...input }).catch((e: unknown) => e);
    expect(await refused({ style: 'loud' })).toMatchObject({
      code: 'invalid_value',
      message: expect.stringContaining('unknown style "loud"; auto or one of: formal-report'),
    });
    expect(await refused({ font: 'comic' })).toMatchObject({
      message: expect.stringContaining('unknown font "comic"; one of: inter'),
    });
    expect(() => documentCreate.input.parse({ name: 'X', theme: 'Ocean' })).toThrow(
      'Unknown theme',
    );
    expect(await refused({ tabs: 'bad.json' })).toMatchObject({ message: '--tabs is not JSON' });
    expect(await refused({ tabs: 'none.json' })).toMatchObject({ code: 'usage' });
    expect(await refused({ tabs: 'typo.json' })).toMatchObject({
      code: 'usage',
      message: expect.stringMatching(/^--tabs tab 1: unknown key "tempalte"; a tab takes /),
    });
    expect(await refused({ tabs: 'shape.json' })).toMatchObject({
      message: expect.stringMatching(/^--tabs tab 1 elements: /),
    });
    expect(await refused({ tabs: 'none.json', template: 'kanban', tab: 'T' })).toMatchObject({
      message: '--tabs holds every tab: give it without --tab, --template',
    });
    expect(await refused({ tabs: 'none.json', file: 'a' })).toMatchObject({
      message: '--tabs holds every tab: give it without -f',
    });
    expect(await refused({ file: 'nums.json' })).toMatchObject({
      code: 'usage',
      message: expect.stringMatching(/^elements 0: /),
    });
    expect(seen).toEqual([]);
  });

  it('says the document was made when its elements or its look are refused after', async () => {
    const files = { 'a.json': '[{"id":"a","type":"text"}]' };
    const elements = setUp(files, {
      changesets: () =>
        Response.json({ error: 'invalid_value', message: 'No such kind.' }, { status: 400 }),
    });
    await expect(
      create(elements.ctx, { name: 'D', file: 'a.json', template: 'slide-deck' }),
    ).rejects.toMatchObject({
      code: 'invalid_value',
      message:
        'document new-1 was made, but its elements for tab "D" were not added: No such kind.',
      hint: 'add them with: livedocuments edit new-1 --tab new-2 -f <file>',
    });
    const bare = setUp(files, { changesets: () => new Response('no', { status: 403 }) });
    await expect(
      create(bare.ctx, { name: 'D', file: 'a.json', template: 'slide-deck' }),
    ).rejects.toMatchObject({
      message: expect.stringContaining('were not added: The api refused it'),
    });
    const down = setUp(files, { changesets: () => new Response('down', { status: 503 }) });
    await expect(
      create(down.ctx, { name: 'D', file: 'a.json', template: 'slide-deck' }),
    ).rejects.toMatchObject({
      status: 503,
      message: expect.stringMatching(/^document new-1 was made.*the api failed\.$/),
    });
    const look = setUp(
      {},
      {
        pages: () => Response.json({ error: 'tab_locked', message: 'Locked.' }, { status: 400 }),
      },
    );
    await expect(create(look.ctx, { name: 'E', finish: 'marker' })).rejects.toMatchObject({
      code: 'tab_locked',
      message: 'document new-1 was made, but its look was refused: Locked.',
      hint: 'restyle it with: livedocuments tab style new-1',
    });
    const lookDown = setUp({}, { pages: () => new Response('down', { status: 503 }) });
    await expect(create(lookDown.ctx, { name: 'E', finish: 'marker' })).rejects.toMatchObject({
      message: 'document new-1 was made, but its look was not set: the api failed.',
    });
  });
});

describe('tab add, as add_tab adds one', () => {
  const tabRoutes = (record: Seen[], answer: () => Response = () => Response.json(written)) =>
    fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}/tabs/new-1/changesets`]: async (r: Request) => {
        record.push({ method: r.method, path: '', body: await r.json() });
        return answer();
      },
    });

  it('makes it in a theme, finish and layout, and adds a file’s elements to a template', async () => {
    const seen: Seen[] = [];
    const ctx = contextOf(tabRoutes(seen), [], [], {
      readInput: async () => '[{"id":"a","type":"text"}]',
    });
    const out = await tabAdd.run!(
      ctx,
      tabAdd.input.parse({
        doc: 'Auth flow',
        name: 'Deck',
        template: 'slide-deck',
        file: 'a.json',
        theme: 'ocean',
        finish: 'professional',
        layout: 'auto',
      }),
    );
    expect(seen.map((s) => s.body)).toEqual([
      {
        replace: {
          template: 'slide-deck',
          layout: 'auto',
          theme: 'ocean',
          finish: 'professional',
          name: 'Deck',
        },
        base: { rev: 0 },
      },
      { operations: [{ op: 'add', element: { id: 'a', type: 'text' } }], base: { rev: 2 } },
    ]);
    expect(tabAdd.text!(out)[0]).toContain('+ n1  text "Hi"');
  });

  it('sends elements alone as the replace, and adds nothing on a dry run', async () => {
    const seen: Seen[] = [];
    const ctxOf = () =>
      contextOf(
        tabRoutes(seen, () => Response.json({ ...written, dryRun: true, changeset: null })),
        [],
        [],
        { readInput: async () => '[{"id":"a","type":"text"}]' },
      );
    await tabAdd.run!(ctxOf(), tabAdd.input.parse({ doc: 'Auth flow', name: 'E', file: 'a.json' }));
    await tabAdd.run!(
      ctxOf(),
      tabAdd.input.parse({
        doc: 'Auth flow',
        name: 'T',
        file: 'a.json',
        template: 'slide-deck',
        dryRun: true,
      }),
    );
    expect(seen.map((s) => s.body)).toEqual([
      { replace: { elements: [{ id: 'a', type: 'text' }], name: 'E' }, base: { rev: 0 } },
      { replace: { template: 'slide-deck', name: 'T' }, base: { rev: 0 } },
    ]);
  });
});

describe('document share and restore', () => {
  it('sends requireSignIn false for --no-require-sign-in', async () => {
    const bodies: unknown[] = [];
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}/share`]: async (r: Request) => {
        bodies.push(await r.json());
        return Response.json({ link: { code: 'abc', role: 'view', expiresAt: null } });
      },
    });
    await documentShare.run!(
      contextOf(api),
      documentShare.input.parse({ doc: 'Auth flow', requireSignIn: false }),
    );
    expect(bodies).toEqual([{ role: 'participate', expiry: 'never', requireSignIn: false }]);
  });

  it('points a restore that finds nothing at the Trash listing', async () => {
    const api = fakeApi({ '/trash': { trash: [] } });
    await expect(documentRestore.run!(contextOf(api), { doc: 'Gone' })).rejects.toMatchObject({
      code: 'not_found',
      hint: 'livedocuments document ls --trash',
    });
  });
});
