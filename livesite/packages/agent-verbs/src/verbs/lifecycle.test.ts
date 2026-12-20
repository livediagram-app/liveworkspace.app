import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import {
  designCreate,
  designRename,
  designRestore,
  designRm,
  designShare,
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

describe('site create', () => {
  it("creates one tab from a file, a template or nothing, marked as the CLI's", async () => {
    const { seen, route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ design: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    const files: Record<string, string> = {
      'a.json': '[{"id":"a","type":"text"}]',
      'r.json': '{"replace":{"elements":[],"theme":"ocean"}}',
    };
    const ctx = contextOf(fakeApi({ '/designs': route }), [], [], {
      readInput: async (p) => files[p]!,
    });
    const out = await designCreate.run!(ctx, { name: 'Shop', file: 'a.json' });
    await designCreate.run!(ctx, { name: 'Retro', tab: 'Board', template: 'wireframe-portfolio' });
    await designCreate.run!(ctx, { name: 'Blank' });
    await designCreate.run!(ctx, { name: 'R', file: 'r.json' });
    expect(seen.map((s) => s.body)).toEqual([
      {
        id: 'new-1',
        name: 'Shop',
        source: 'cli',
        tabs: [{ id: 'new-2', name: 'Shop', elements: [{ id: 'a', type: 'text' }], compile: true }],
      },
      {
        id: 'new-3',
        name: 'Retro',
        source: 'cli',
        tabs: [{ id: 'new-4', name: 'Board', template: 'wireframe-portfolio', compile: true }],
      },
      {
        id: 'new-5',
        name: 'Blank',
        source: 'cli',
        tabs: [{ id: 'new-6', name: 'Blank', elements: [], compile: true }],
      },
      {
        id: 'new-7',
        name: 'R',
        source: 'cli',
        // The file's theme is kept, for the api to paint the tab in.
        tabs: [{ id: 'new-8', name: 'R', elements: [], theme: 'ocean', compile: true }],
      },
    ]);
    expect(designCreate.text!(out)).toEqual([
      '+ site new-1 "Shop" · 1 tab · https://livesite.app/design/new-1',
    ]);
    expect(designCreate.quiet!(out)).toEqual(['new-1']);
  });

  it('says how many tabs landed', async () => {
    const api = fakeApi({
      '/designs': () =>
        Response.json({ design: { id: 'abcdef1234', name: 'X', tabs: [{}, {}] } }, { status: 201 }),
    });
    expect((await designCreate.run!(contextOf(api), { name: 'X' })).text).toBe(
      '+ site abcdef12 "X" · 2 tabs · https://livesite.app/design/abcdef1234',
    );
  });

  it('refuses edit operations, an unknown file, and both a file and a template', async () => {
    const files: Record<string, string> = { 'ops.txt': 'rm n1', 'x.json': '{"a":1}' };
    const ctx = contextOf(fakeApi({}), [], [], { readInput: async (p) => files[p]! });
    expect(
      await designCreate.run!(ctx, { name: 'S', file: 'ops.txt' }).catch((e: unknown) => e),
    ).toMatchObject({
      status: 400,
      message: 'ops.txt holds edit operations, which change a tab that exists',
    });
    expect(
      await designCreate.run!(ctx, { name: 'S', file: '-' }).catch((e: unknown) => e),
    ).toBeDefined();
    expect(
      await designCreate.run!(ctx, { name: 'S', file: 'x.json' }).catch((e: unknown) => e),
    ).toMatchObject({ code: 'unknown_source', message: "can't tell what x.json holds" });
    const stdin = contextOf(fakeApi({}), [], [], { readInput: async () => 'rm n1' });
    expect(
      await designCreate.run!(stdin, { name: 'S', file: '-' }).catch((e: unknown) => e),
    ).toMatchObject({ message: 'stdin holds edit operations, which change a tab that exists' });
  });
});

describe('site create: style, both sources, several tabs', () => {
  const posted = () => {
    const { seen, route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ design: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    return { seen, api: fakeApi({ '/designs': route }) };
  };
  const files: Record<string, string> = {
    'e.json': '[{"id":"a","type":"text"}]',
    'r.json': '{"replace":{"elements":[],"theme":"ocean","finish":"marker","layout":"preserve"}}',
    'tabs.json': JSON.stringify([
      { name: 'Home', template: 'blank-wireframe-browser', elements: [{ id: 'b', type: 'text' }] },
      { elements: [{ id: 'c', type: 'text' }], theme: 'forest' },
      { template: 'wireframe-portfolio' },
      {},
    ]),
    'one.json': '{"name":"Solo","elements":[]}',
    'bad.json': '[{"theme":"nope"}]',
    'typo.json': '[{"name":"A","tempalte":"wireframe-portfolio"}]',
    'none.json': '[]',
    'junk.json': '{',
  };
  const read = { readInput: async (p: string) => files[p]! };

  it("sends --theme and --finish, winning over the file, and a template with the file's elements", async () => {
    const { seen, api } = posted();
    const ctx = contextOf(api, [], [], read);
    await designCreate.run!(
      ctx,
      designCreate.input.parse({ name: 'A', file: 'r.json', theme: 'mocha', finish: 'sketch' }),
    );
    await designCreate.run!(ctx, {
      name: 'B',
      file: 'e.json',
      template: 'blank-wireframe-browser',
    });
    expect(seen.map((s) => (s.body as { tabs: unknown[] }).tabs[0])).toEqual([
      {
        id: 'new-2',
        name: 'A',
        elements: [],
        layout: 'preserve',
        theme: 'mocha',
        finish: 'sketch',
        compile: true,
      },
      {
        id: 'new-4',
        name: 'B',
        elements: [{ id: 'a', type: 'text' }],
        template: 'blank-wireframe-browser',
        compile: true,
      },
    ]);
  });

  it("makes several tabs from --tabs, checked by create_design's schema", async () => {
    const { seen, api } = posted();
    const ctx = contextOf(api, [], [], read);
    const out = await designCreate.run!(
      ctx,
      designCreate.input.parse({ name: 'L', tabs: 'tabs.json', theme: 'ocean', finish: 'sketch' }),
    );
    const tabs = (seen[0]!.body as { tabs: { name: string }[] }).tabs;
    expect(tabs[0]).toEqual({
      id: 'new-2',
      name: 'Home',
      template: 'blank-wireframe-browser',
      elements: [{ id: 'b', type: 'text' }],
      theme: 'ocean',
      finish: 'sketch',
      compile: true,
    });
    expect(tabs[1]).toMatchObject({ name: 'Tab 2', theme: 'forest', compile: true });
    expect(tabs[2]!.name).not.toBe('Tab 3');
    expect(tabs[3]).toMatchObject({ name: 'Tab 4', elements: [] });
    expect(out.text).toContain('· 4 tabs ·');
    await designCreate.run!(ctx, { name: 'S', tabs: 'one.json' });
    expect((seen[1]!.body as { tabs: unknown[] }).tabs).toEqual([
      { id: 'new-7', name: 'Solo', elements: [], compile: true },
    ]);
  });

  it('refuses --tabs beside -f, --template or --tab, and a file that is not JSON or not tabs', async () => {
    const ctx = contextOf(fakeApi({}), [], [], read);
    const refused = (input: Parameters<NonNullable<typeof designCreate.run>>[1]) =>
      designCreate.run!(ctx, input).catch((e: unknown) => e);
    expect(await refused({ name: 'S', tabs: 'tabs.json', tab: 'X' })).toMatchObject({
      code: 'usage',
      message: 'give --tabs, or -f, --template and --tab, not both',
    });
    expect(await refused({ name: 'S', tabs: 'junk.json' })).toMatchObject({
      message: '--tabs is not JSON',
    });
    expect(await refused({ name: 'S', tabs: 'bad.json' })).toMatchObject({
      code: 'invalid_value',
      message: expect.stringMatching(/^--tabs 0\.theme: /),
    });
    expect(await refused({ name: 'S', tabs: 'typo.json' })).toMatchObject({
      message: expect.stringMatching(/^--tabs tab 1: unknown key "tempalte"; a tab takes name, /),
    });
    expect(await refused({ name: 'S', tabs: 'none.json' })).toMatchObject({
      message: expect.stringMatching(/^--tabs: /),
    });
  });
});

describe('site rename, share, rm and restore', () => {
  const docRoutes = (answer: Parameters<typeof recorder>[0]) => {
    const r = recorder(answer);
    return {
      ...r,
      api: fakeApi({
        ...library,
        [`/designs/${DOC_A}`]: (req: Request) =>
          req.method === 'GET' ? Response.json(tabsOfA[`/designs/${DOC_A}`]) : r.route(req),
        [`/designs/${DOC_A}/share`]: r.route,
        '/trash': r.route,
        [`/trash/${DOC_A}/restore`]: r.route,
        '/trash/cccc0000-0000/restore': r.route,
      }),
    };
  };

  it('renames through the design route', async () => {
    const { seen, api } = docRoutes(() => Response.json({ design: { name: 'Sign-in' } }));
    const out = await designRename.run!(contextOf(api), { site: 'Auth flow', name: 'Sign-in' });
    expect(seen).toEqual([{ method: 'PUT', path: `/designs/${DOC_A}`, body: { name: 'Sign-in' } }]);
    expect(designRename.text!(out)).toEqual(['~ site aaaa1111 "Auth flow"→"Sign-in"']);
    expect(designRename.quiet!(out)).toEqual([DOC_A]);
  });

  it("makes a share link on the profile's host", async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'edit', expiresAt: null } }),
    );
    const out = await designShare.run!(
      contextOf(api),
      designShare.input.parse({ site: 'Auth flow', role: 'edit' }),
    );
    expect(seen[0]).toMatchObject({ method: 'POST', body: { role: 'edit', expiry: 'never' } });
    expect(out).toEqual({
      text: 'https://livesite.app/design/shared?s=abc',
      url: 'https://livesite.app/design/shared?s=abc',
      role: 'edit',
      expiresAt: null,
    });
    expect(designShare.text!(out)).toEqual([out.url]);
    expect(designShare.quiet!(out)).toEqual([out.url]);
  });

  it('sends Require Sign In and email domains only when asked', async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'view', expiresAt: null } }),
    );
    await designShare.run!(
      contextOf(api),
      designShare.input.parse({
        site: 'Auth flow',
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
    await designShare.run!(
      contextOf(api),
      designShare.input.parse({ site: 'Auth flow', role: 'view' }),
    );
    expect(seen[1]!.body).toEqual({ role: 'view', expiry: 'never' });
  });

  it('moves a design to the Trash, naming how to restore it; a refusal throws', async () => {
    const { seen, api } = docRoutes(() => undefined);
    const out = await designRm.run!(contextOf(api), { site: 'Auth flow' });
    expect(seen).toEqual([{ method: 'DELETE', path: `/designs/${DOC_A}`, body: undefined }]);
    expect(out.text).toBe(
      `- site aaaa1111 "Auth flow" · in the Trash for 30 days · restore: livesite site restore ${DOC_A}`,
    );
    const refused = docRoutes(() => Response.json({ error: 'forbidden' }, { status: 403 }));
    await expect(
      designRm.run!(contextOf(refused.api), { site: 'Auth flow' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('restores from the Trash by name, id or prefix, refusing none and several', async () => {
    const trash = [
      { id: DOC_A, name: 'Old', teamId: null, teamName: null },
      { id: 'aaaa9999-0000', name: 'Old', teamId: 't', teamName: 'Design' },
      { id: 'cccc0000-0000', name: 'Other', teamId: null, teamName: null },
    ];
    const { seen, api } = docRoutes((path) =>
      path === '/trash' ? Response.json({ trash }) : Response.json({ design: {} }),
    );
    expect((await designRestore.run!(contextOf(api), { site: 'cccc' })).text).toBe(
      '+ site cccc0000 "Other" restored',
    );
    expect(seen.at(-1)).toMatchObject({ method: 'POST', path: '/trash/cccc0000-0000/restore' });
    expect((await designRestore.run!(contextOf(api), { site: DOC_A })).id).toBe(DOC_A);
    expect(
      await designRestore.run!(contextOf(api), { site: 'old' }).catch((e: unknown) => e),
    ).toMatchObject({
      status: 404,
      code: 'ambiguous',
      lines: ['aaaa1  "Old"  personal', 'aaaa9  "Old"  Design'],
    });
    expect(
      await designRestore.run!(contextOf(api), { site: 'nope' }).catch((e: unknown) => e),
    ).toMatchObject({
      code: 'not_found',
      message: 'nothing in the Trash matches "nope"',
      hint: 'livesite site ls --trash',
    });
    expect(designRestore.quiet!({ id: 'x', text: '' })).toEqual(['x']);
  });
});

describe('tab add, rename and rm', () => {
  it('adds a tab as a replace changeset on a new id, based on revision 0', async () => {
    const { seen, route } = recorder(() =>
      Response.json(
        written(
          `+ n1  square "A"\nrev 0→1 · cs_1 · lint clean · revert: livesite changeset revert ${DOC_A} cs_1`,
        ),
      ),
    );
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/designs/${DOC_A}/tabs/new-1/changesets`]: route,
    });
    const out = await tabAdd.run!(
      contextOf(api),
      tabAdd.input.parse({
        site: 'Auth flow',
        name: 'Board',
        template: 'wireframe-portfolio',
        summary: 'Board',
      }),
    );
    expect(seen[0]!.body).toEqual({
      replace: { template: 'wireframe-portfolio', name: 'Board' },
      base: { rev: 0 },
      summary: 'Board',
    });
    // Named first, and undone by tab rm: a revert would take its elements and leave the tab.
    expect(tabAdd.text!(out)).toEqual([
      `+ tab new-1 "Board"\n+ n1  square "A"\nrev 0→1 · cs_1 · lint clean · undo: livesite tab rm ${DOC_A} new-1`,
    ]);
    expect(tabAdd.quiet!(out)).toEqual(['cs_1']);
    expect(tabAdd.quiet!({ ...out, changeset: null })).toEqual([]);
  });

  it("fills a new tab from a file, the flags winning over the file's theme, finish and layout", async () => {
    const { seen, route } = recorder(() => Response.json(written('rev 0→1 · cs_1 · lint clean')));
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/designs/${DOC_A}/tabs/new-1/changesets`]: route,
    });
    const files: Record<string, string> = {
      'r.json': '{"replace":{"elements":[],"theme":"ocean","finish":"marker","layout":"auto"}}',
    };
    const ctx = contextOf(api, [], [], { readInput: async (p) => files[p]! });
    await tabAdd.run!(
      ctx,
      tabAdd.input.parse({
        site: 'Auth flow',
        name: 'B',
        file: 'r.json',
        finish: 'sketch',
        layout: 'preserve',
      }),
    );
    expect(seen[0]!.body).toMatchObject({
      replace: { elements: [], theme: 'ocean', finish: 'sketch', layout: 'preserve', name: 'B' },
    });
    expect(
      await tabAdd.run!(
        ctx,
        tabAdd.input.parse({
          site: 'Auth flow',
          name: 'B',
          file: 'r.json',
          template: 'blank-wireframe-browser',
        }),
      ).catch((e: unknown) => e),
    ).toMatchObject({ code: 'usage', message: 'give -f or --template, not both' });
  });

  it('renames through the name route and deletes through the tab route', async () => {
    const { seen, route } = recorder((_, method) =>
      method === 'PUT' ? Response.json({ tab: { name: 'Summary' } }) : undefined,
    );
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/designs/${DOC_A}/tabs/tab-one-0000/name`]: route,
      [`/designs/${DOC_A}/tabs/tab-two-0000`]: route,
    });
    const renamed = await tabRename.run!(contextOf(api), {
      site: 'Auth flow',
      tab: 'Overview',
      name: 'Summary',
    });
    expect(tabRename.text!(renamed)).toEqual(['~ tab tab-one-0000 "Overview"→"Summary"']);
    const removed = await tabRm.run!(contextOf(api), { site: 'Auth flow', tab: 'Details' });
    expect(tabRm.text!(removed)).toEqual(['- tab tab-two-0000 "Details"']);
    expect(tabRm.quiet!(removed)).toEqual(['tab-two-0000']);
    expect(seen.map((s) => `${s.method} ${s.path}`)).toEqual([
      `PUT /designs/${DOC_A}/tabs/tab-one-0000/name`,
      `DELETE /designs/${DOC_A}/tabs/tab-two-0000`,
    ]);
  });
});
