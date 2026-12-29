import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { designCreate, designRename, designRestore, designRm, designShare } from './lifecycle';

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
    await designCreate.run!(ctx, { name: 'Retro', template: 'wireframe-portfolio' });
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
        tabs: [{ id: 'new-4', name: 'Retro', template: 'wireframe-portfolio', compile: true }],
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
      '+ site new-1 "Shop" · 1 tab · https://livesites.app/design/new-1',
    ]);
    expect(designCreate.quiet!(out)).toEqual(['new-1']);
  });

  it('says how many tabs landed', async () => {
    const api = fakeApi({
      '/designs': () =>
        Response.json({ design: { id: 'abcdef1234', name: 'X', tabs: [{}, {}] } }, { status: 201 }),
    });
    expect((await designCreate.run!(contextOf(api), { name: 'X' })).text).toBe(
      '+ site abcdef12 "X" · 2 tabs · https://livesites.app/design/abcdef1234',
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

describe('site create: style and both sources, one tab', () => {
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

  // A site has one tab (docs/specs/015-api/cli.md "One tab"): no --tab, no --tabs.
  it('takes no --tab and no --tabs', () => {
    expect(Object.keys(designCreate.input.shape)).not.toContain('tab');
    expect(Object.keys(designCreate.input.shape)).not.toContain('tabs');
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
      text: 'https://livesites.app/design/shared?s=abc',
      url: 'https://livesites.app/design/shared?s=abc',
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
      `- site aaaa1111 "Auth flow" · in the Trash for 30 days · restore: livesites site restore ${DOC_A}`,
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
      hint: 'livesites site ls --trash',
    });
    expect(designRestore.quiet!({ id: 'x', text: '' })).toEqual(['x']);
  });
});
