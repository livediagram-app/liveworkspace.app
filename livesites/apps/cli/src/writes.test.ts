import { describe, expect, it } from 'vitest';
import { run } from './main';
import { capabilities, fakeIo, NOW, TOKEN, type Route } from './testing/fake-io';

const DOC = 'aaaa1111-0000-4000-8000-000000000001';

// A one-site host.
const host: Route = (_request, url) => {
  if (url.pathname === '/api/sites')
    return Response.json({
      sites: [{ id: DOC, name: 'Auth flow', savedAt: NOW, ownerId: 'u' }],
    });
  if (url.pathname === '/api/teams') return Response.json({ teams: [] });
  if (url.pathname === `/api/sites/${DOC}`)
    return Response.json({
      site: { id: DOC, name: 'Auth flow', tabs: [{ id: 'main', name: 'Main', orderIndex: 0 }] },
    });
  return undefined;
};

const session = (route: Route, more: Parameters<typeof fakeIo>[0] = {}) =>
  fakeIo({ env: { LIVESITES_TOKEN: TOKEN }, routes: [capabilities, route], ...more });

async function cli(io: ReturnType<typeof fakeIo>, argv: string[]) {
  const before = { out: io.out().length, err: io.err().length };
  const code = await run(argv, io);
  return { code, out: io.out().slice(before.out), err: io.err().slice(before.err) };
}

describe('changing a site from the CLI', () => {
  it('sends the changes a file holds and prints what changed', async () => {
    const sent: unknown[] = [];
    const route: Route = async (request, url) => {
      if (url.pathname !== `/api/sites/${DOC}/tabs/main/site`) return host(request, url);
      sent.push(JSON.parse(await request.text()));
      return Response.json({
        tab: { id: 'main', rev: 6 },
        lines: ['+ page p2 /menu "Menu"'],
        pages: [],
        checks: [],
      });
    };
    const changes = [{ op: 'add_page', title: 'Menu' }];
    const io = session(route, { files: { '/work/menu.json': JSON.stringify(changes) } });
    const result = await cli(io, ['site', 'change', 'Auth flow', '--changes', 'menu.json']);
    expect(result.code).toBe(0);
    expect(result.out).toContain('+ page p2 /menu "Menu"');
    expect(sent).toEqual([{ changes }]);
  });
});

describe('creating from the CLI', () => {
  it("creates a site from a template with a fresh id, as the CLI's", async () => {
    const posted: unknown[] = [];
    const create: Route = async (request, url) => {
      if (url.pathname !== '/api/sites' || request.method !== 'POST') return undefined;
      const body = JSON.parse(await request.text()) as {
        id: string;
        name: string;
        tabs: unknown[];
      };
      posted.push(body);
      return Response.json(
        { site: { id: body.id, name: body.name, tabs: body.tabs } },
        { status: 201 },
      );
    };
    const io = session(create);
    const result = await cli(io, ['site', 'create', 'Shop', '--template', 'bakery']);
    expect(result.code).toBe(0);
    const [body] = posted as {
      id: string;
      source: string;
      tabs: { id: string }[];
    }[];
    expect(body!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(body!.tabs[0]!.id).not.toBe(body!.id);
    expect(body).toMatchObject({
      source: 'cli',
      tabs: [{ template: 'bakery' }],
    });
    expect(result.out).toBe(
      `+ site ${body!.id.slice(0, 8)} "Shop" · 1 tab · https://www.livesites.app/site/${body!.id}\n`,
    );
  });

  it('sends requireSignIn false for --no-require-sign-in, and nothing about it when not given', async () => {
    const shared: unknown[] = [];
    const share: Route = async (request, url) => {
      if (url.pathname !== `/api/sites/${DOC}/share`) return host(request, url);
      shared.push(JSON.parse(await request.text()));
      return Response.json({ link: { code: 'abc', role: 'view', expiresAt: null } });
    };
    const io = session(share);
    expect((await cli(io, ['site', 'share', 'Auth flow', '--no-require-sign-in'])).code).toBe(0);
    await cli(io, ['site', 'share', 'Auth flow', '--require-sign-in']);
    await cli(io, ['site', 'share', 'Auth flow']);
    expect(shared).toEqual([
      { role: 'participate', expiry: 'never', requireSignIn: false },
      { role: 'participate', expiry: 'never', requireSignIn: true },
      { role: 'participate', expiry: 'never' },
    ]);
  });

  // docs/specs/015-api/cli.md "One tab" and "No drawn elements": refused before anything is sent.
  it.each([
    [['tab', 'add', 'Auth flow', 'Board'], 'add a page with livesites site change instead'],
    [
      ['edit', 'Auth flow', '-f', 'ops.txt'],
      'not drawn elements; change it with livesites site change',
    ],
    [['page', 'set', 'Auth flow', '--page', '1'], 'no longer has wireframe pages'],
  ])('refuses %j, and sends nothing', async (argv, words) => {
    const io = session(host);
    const refused = await cli(io, argv);
    expect(refused.code).toBe(2);
    expect(refused.err).toContain(words);
    expect(io.requests).toEqual([]);
  });
});
