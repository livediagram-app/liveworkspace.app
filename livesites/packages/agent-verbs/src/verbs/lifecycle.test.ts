import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { siteCreate, siteRename, siteRestore, siteRm, siteShare } from './lifecycle';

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
  it("creates one tab from a template or nothing, marked as the CLI's", async () => {
    const { seen, route } = recorder((_, __, body) => {
      const b = body as { id: string; name: string; tabs: unknown[] };
      return Response.json({ site: { id: b.id, name: b.name, tabs: b.tabs } }, { status: 201 });
    });
    const ctx = contextOf(fakeApi({ '/sites': route }));
    const out = await siteCreate.run!(
      ctx,
      siteCreate.input.parse({
        name: 'Shop',
        template: 'bakery',
        theme: 'mocha',
        finish: 'sketch',
      }),
    );
    await siteCreate.run!(ctx, { name: 'Blank' });
    expect(seen.map((s) => s.body)).toEqual([
      {
        id: 'new-1',
        name: 'Shop',
        source: 'cli',
        tabs: [
          {
            id: 'new-2',
            name: 'Shop',
            template: 'bakery',
            theme: 'mocha',
            finish: 'sketch',
            compile: true,
          },
        ],
      },
      {
        id: 'new-3',
        name: 'Blank',
        source: 'cli',
        tabs: [{ id: 'new-4', name: 'Blank', compile: true }],
      },
    ]);
    expect(siteCreate.text!(out)).toEqual([
      '+ site new-1 "Shop" · 1 tab · https://livesites.app/site/new-1',
    ]);
    expect(siteCreate.quiet!(out)).toEqual(['new-1']);
  });

  it('says how many tabs landed', async () => {
    const api = fakeApi({
      '/sites': () =>
        Response.json({ site: { id: 'abcdef1234', name: 'X', tabs: [{}, {}] } }, { status: 201 }),
    });
    expect((await siteCreate.run!(contextOf(api), { name: 'X' })).text).toBe(
      '+ site abcdef12 "X" · 2 tabs · https://livesites.app/site/abcdef1234',
    );
  });

  // A site has one tab (docs/specs/015-api/cli.md "One tab"): no --tab, no --tabs.
  it('takes no --tab, no --tabs and no elements file', () => {
    expect(Object.keys(siteCreate.input.shape)).not.toContain('tab');
    expect(Object.keys(siteCreate.input.shape)).not.toContain('tabs');
    expect(Object.keys(siteCreate.input.shape)).not.toContain('file');
  });
});

describe('site rename, share, rm and restore', () => {
  const docRoutes = (answer: Parameters<typeof recorder>[0]) => {
    const r = recorder(answer);
    return {
      ...r,
      api: fakeApi({
        ...library,
        [`/sites/${DOC_A}`]: (req: Request) =>
          req.method === 'GET' ? Response.json(tabsOfA[`/sites/${DOC_A}`]) : r.route(req),
        [`/sites/${DOC_A}/share`]: r.route,
        '/trash': r.route,
        [`/trash/${DOC_A}/restore`]: r.route,
        '/trash/cccc0000-0000/restore': r.route,
      }),
    };
  };

  it('renames through the site route', async () => {
    const { seen, api } = docRoutes(() => Response.json({ site: { name: 'Sign-in' } }));
    const out = await siteRename.run!(contextOf(api), { site: 'Auth flow', name: 'Sign-in' });
    expect(seen).toEqual([{ method: 'PUT', path: `/sites/${DOC_A}`, body: { name: 'Sign-in' } }]);
    expect(siteRename.text!(out)).toEqual(['~ site aaaa1111 "Auth flow"→"Sign-in"']);
    expect(siteRename.quiet!(out)).toEqual([DOC_A]);
  });

  it("makes a share link on the profile's host", async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'edit', expiresAt: null } }),
    );
    const out = await siteShare.run!(
      contextOf(api),
      siteShare.input.parse({ site: 'Auth flow', role: 'edit' }),
    );
    expect(seen[0]).toMatchObject({ method: 'POST', body: { role: 'edit', expiry: 'never' } });
    expect(out).toEqual({
      text: 'https://livesites.app/site/shared?s=abc',
      url: 'https://livesites.app/site/shared?s=abc',
      role: 'edit',
      expiresAt: null,
    });
    expect(siteShare.text!(out)).toEqual([out.url]);
    expect(siteShare.quiet!(out)).toEqual([out.url]);
  });

  it('sends Require Sign In and email domains only when asked', async () => {
    const { seen, api } = docRoutes(() =>
      Response.json({ link: { code: 'abc', role: 'view', expiresAt: null } }),
    );
    await siteShare.run!(
      contextOf(api),
      siteShare.input.parse({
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
    await siteShare.run!(
      contextOf(api),
      siteShare.input.parse({ site: 'Auth flow', role: 'view' }),
    );
    expect(seen[1]!.body).toEqual({ role: 'view', expiry: 'never' });
  });

  it('moves a site to the Trash, naming how to restore it; a refusal throws', async () => {
    const { seen, api } = docRoutes(() => undefined);
    const out = await siteRm.run!(contextOf(api), { site: 'Auth flow' });
    expect(seen).toEqual([{ method: 'DELETE', path: `/sites/${DOC_A}`, body: undefined }]);
    expect(out.text).toBe(
      `- site aaaa1111 "Auth flow" · in the Trash for 30 days · restore: livesites site restore ${DOC_A}`,
    );
    const refused = docRoutes(() => Response.json({ error: 'forbidden' }, { status: 403 }));
    await expect(siteRm.run!(contextOf(refused.api), { site: 'Auth flow' })).rejects.toMatchObject({
      status: 403,
    });
  });

  it('restores from the Trash by name, id or prefix, refusing none and several', async () => {
    const trash = [
      { id: DOC_A, name: 'Old', teamId: null, teamName: null },
      { id: 'aaaa9999-0000', name: 'Old', teamId: 't', teamName: 'Design' },
      { id: 'cccc0000-0000', name: 'Other', teamId: null, teamName: null },
    ];
    const { seen, api } = docRoutes((path) =>
      path === '/trash' ? Response.json({ trash }) : Response.json({ site: {} }),
    );
    expect((await siteRestore.run!(contextOf(api), { site: 'cccc' })).text).toBe(
      '+ site cccc0000 "Other" restored',
    );
    expect(seen.at(-1)).toMatchObject({ method: 'POST', path: '/trash/cccc0000-0000/restore' });
    expect((await siteRestore.run!(contextOf(api), { site: DOC_A })).id).toBe(DOC_A);
    expect(
      await siteRestore.run!(contextOf(api), { site: 'old' }).catch((e: unknown) => e),
    ).toMatchObject({
      status: 404,
      code: 'ambiguous',
      lines: ['aaaa1  "Old"  personal', 'aaaa9  "Old"  Design'],
    });
    expect(
      await siteRestore.run!(contextOf(api), { site: 'nope' }).catch((e: unknown) => e),
    ).toMatchObject({
      code: 'not_found',
      message: 'nothing in the Trash matches "nope"',
      hint: 'livesites site ls --trash',
    });
    expect(siteRestore.quiet!({ id: 'x', text: '' })).toEqual(['x']);
  });
});
