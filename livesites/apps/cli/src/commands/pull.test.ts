import { describe, expect, it } from 'vitest';
import type { ShapeElement } from '@livesites/design';
import { run } from '../main';
import { PULL_FILES, type PullFile } from '../sync/pull-file';
import { fakeIo, NOW, TOKEN, type FakeIo, type Route } from '../testing/fake-io';

// `pull` through the whole command (docs/specs/015-api/blueprints/cli.md "Pull", CLI27), on a fake host.

const DOC = 'aaaa1111-0000-4000-8000-000000000001';
const HOST = 'https://www.livesites.app';
const square = (id: string, label: string, x = 0): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
});

type HostTab = { name: string; rev: number; elements: unknown[]; folder?: string; theme?: string };

function host(
  options: {
    format?: number;
    noEtag?: string[];
  } = {},
) {
  const tabs = new Map<string, HostTab>([
    ['main', { name: 'Main', rev: 3, elements: [square('web', 'Web app')], folder: 'Core' }],
    ['flow', { name: 'Main', rev: 7, elements: [] }],
  ]);
  const route: Route = (_request, url) => {
    const path = url.pathname;
    if (path === '/api/capabilities')
      return Response.json({
        apiBase: `${HOST}/api`,
        authEnabled: true,
        siteFormat: options.format ?? 2,
      });
    if (path === '/api/share/CODE1234')
      return Response.json({ site: { id: DOC, name: 'Shop: Checkout' } });
    if (path === `/api/sites/${DOC}`)
      return Response.json({
        site: {
          id: DOC,
          name: 'Shop: Checkout',
          tabs: [...tabs].map(([id, t], i) => ({
            id,
            name: t.name,
            orderIndex: i,
            ...(t.folder ? { folder: t.folder } : {}),
          })),
        },
      });
    const tab = /^\/api\/sites\/[^/]+\/tabs\/([^/]+)(\/.*)?$/.exec(path);
    if (!tab) return undefined;
    const [, tabId, rest] = tab;
    const stored = tabs.get(tabId!);
    if (rest === '/render.svg') return new Response(`<svg data-tab="${tabId}"/>`);
    if (!stored) return Response.json({ error: 'not_found' }, { status: 404 });
    return new Response(
      JSON.stringify({
        tab: {
          id: tabId,
          name: stored.name,
          elements: stored.elements,
          ...(stored.theme ? { theme: stored.theme } : {}),
        },
      }),
      options.noEtag?.includes(tabId!) ? {} : { headers: { ETag: `W/"${stored.rev}"` } },
    );
  };
  return { route, tabs };
}

async function cli(argv: string[], route: Route, io?: FakeIo) {
  const used = io ?? fakeIo({ env: { LIVESITES_TOKEN: TOKEN }, routes: [route] });
  // The fake io keeps every stream since it was made; a call reads only what it printed.
  const [outBefore, errBefore] = [used.out().length, used.err().length];
  const code = await run(argv, used);
  return { code, io: used, out: used.out().slice(outBefore), err: used.err().slice(errBefore) };
}

const pulledFile = (io: FakeIo, path = '/work/shop-checkout.livesites.json'): PullFile => {
  const parsed = PULL_FILES.parse(io.fileMap.get(path)!.data);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.file;
};

const edit = (io: FakeIo, path: string, change: (file: PullFile) => void) => {
  const file = pulledFile(io, path);
  change(file);
  io.fileMap.set(path, { data: JSON.stringify(file), mode: 0o644 });
};

describe('pull', () => {
  it('writes the site with every tab, its folder and revision', async () => {
    const h = host();
    const { code, out, io } = await cli(['pull', DOC], h.route);
    expect(code).toBe(0);
    expect(out).toBe('/work/shop-checkout.livesites.json\n');
    const file = pulledFile(io);
    expect(file.site.tabs.map((t) => [t.id, t.folder])).toEqual([
      ['main', 'Core'],
      ['flow', undefined],
    ]);
    expect(file.livesitesSync).toMatchObject({
      host: HOST,
      pulledAt: NOW,
      tabs: { main: { rev: 3 }, flow: { rev: 7 } },
    });
  });

  it('adds a drawing per tab with --svg, telling apart tabs of one name', async () => {
    const { out, io } = await cli(['pull', DOC, '--to', 'out/', '--svg'], host().route);
    expect(out.trim().split('\n')).toEqual([
      'out/shop-checkout.livesites.json',
      'out/shop-checkout.main.svg',
      'out/shop-checkout.main-flow.svg',
    ]);
    expect(io.fileMap.get('out/shop-checkout.main.svg')!.data).toBe('<svg data-tab="main"/>');
  });

  it('keeps its own file on a repeat pull, and steps aside for another site’s', async () => {
    const h = host();
    const first = await cli(['pull', DOC], h.route);
    const again = await cli(['pull', DOC], h.route, first.io);
    expect(again.out).toContain('/work/shop-checkout.livesites.json');
    const other = {
      ...pulledFile(first.io),
      site: { ...pulledFile(first.io).site, id: 'other-site' },
    };
    first.io.fileMap.set('/work/shop-checkout.livesites.json', {
      data: JSON.stringify(other),
      mode: 0o644,
    });
    const stepped = await cli(['pull', DOC], h.route, first.io);
    expect(stepped.out).toBe('/work/shop-checkout-aaaa1111.livesites.json\n');
    // The file it stepped aside to is its own from then on: pulled again, and guarded as the plain one is.
    const own = '/work/shop-checkout-aaaa1111.livesites.json';
    expect((await cli(['pull', DOC], h.route, first.io)).out).toBe(`${own}\n`);
    edit(first.io, own, (f) => f.site.tabs[0]!.elements.push(square('api', 'API', 200)));
    expect((await cli(['pull', DOC], h.route, first.io)).err).toContain(
      `error: ${own} was changed here since it was pulled; not overwritten`,
    );
    // A file there that is not this site's pull file holds no edits of its own to keep.
    first.io.fileMap.set(own, { data: 'not a pull file', mode: 0o644 });
    expect((await cli(['pull', DOC], h.route, first.io)).code).toBe(0);
    expect(pulledFile(first.io, own).site.id).toBe(DOC);
  });

  it('refuses to overwrite changes made here, unless --force drops them', async () => {
    const h = host();
    const first = await cli(['pull', DOC], h.route);
    const path = '/work/shop-checkout.livesites.json';
    edit(first.io, path, (f) => f.site.tabs[0]!.elements.push(square('api', 'API', 200)));
    const edited = first.io.fileMap.get(path)!.data;
    const refused = await cli(['pull', DOC], h.route, first.io);
    expect(refused.code).toBe(1);
    expect(refused.err).toContain(
      `error: ${path} was changed here since it was pulled; not overwritten`,
    );
    expect(refused.err).toContain(`hint: drop those changes: livesites pull "${DOC}" --force`);
    expect(first.io.fileMap.get(path)!.data).toBe(edited);
    const forced = await cli(['pull', DOC, '--force'], h.route, first.io);
    expect(forced.code).toBe(0);
    expect(first.io.fileMap.get(path)!.data).not.toContain('"API"');
  });

  it('refuses over a change to anything on a tab, its name included', async () => {
    const h = host();
    const first = await cli(['pull', DOC], h.route);
    edit(first.io, '/work/shop-checkout.livesites.json', (f) => {
      f.site.tabs[0]!.name = 'Renamed here';
    });
    expect((await cli(['pull', DOC], h.route, first.io)).code).toBe(1);
  });

  it('pulls through a share link, sending its code', async () => {
    const { code, io } = await cli(['pull', `${HOST}/site/shared?s=CODE1234`], host().route);
    expect(code).toBe(0);
    expect(
      io.requests
        .filter((r) => r.url.includes(`/sites/${DOC}`))
        .every((r) => r.headers.get('X-Share-Code') === 'CODE1234'),
    ).toBe(true);
  });

  it('fails when the host names no revision for a tab', async () => {
    const { code, err } = await cli(['pull', DOC], host({ noEtag: ['flow'] }).route);
    expect(code).toBe(7);
    expect(err).toContain('the host named no revision for tab "Main"');
  });

  it('refuses a host that stores a newer design format', async () => {
    const { code, err } = await cli(['pull', DOC], host({ format: 99 }).route);
    expect(code).toBe(1);
    expect(err).toContain('stores sites in format 99; this livesites reads format 2');
    expect(err).toContain('npm install -g liveworkspace@latest, or npx liveworkspace@latest');
  });
});
