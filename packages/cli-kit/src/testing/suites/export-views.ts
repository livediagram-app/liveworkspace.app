// Every product CLI's `export --all` tests (CLI29, E24) and a pull file read offline (CLI70), run by its
// commands/export-views.test.ts with its own formats and views.
import { describe, expect, it } from 'vitest';
import { EXPORT_RATE_RETRY_MS } from '../../item/export';
import type { CliItem } from '../../item/item';
import type { FileTab, PullFiles } from '../../item/pull-file';
import { NOW, TOKEN, type FakeIo, type Route } from '../fake-io';
import type { CliSuiteFacts } from './facts';

type Element = { id: string; [field: string]: unknown };
export type LooseTab = {
  id: string;
  name: string;
  elements: Element[];
  folder?: string;
  [field: string]: unknown;
};

export type ExportViewsFacts<Io extends FakeIo, File, Tab extends FileTab> = Pick<
  CliSuiteFacts<Io>,
  'fakeIo' | 'run'
> & {
  item: CliItem;
  files: PullFiles<File, Tab>;
  // The origin the files are pulled from.
  host: string;
  // The item's fields beyond its name and tabs.
  fields: Record<string, unknown>;
  // What the totals line counts.
  counted: { one: string; many: string };
  // The formats written from a tab's own model, and how the formats test reads in the report.
  texts: { format: string; extension: string }[];
  drawn: string;
  // A format the verb does not offer, and what it says when `--all` is missing.
  unknownFormat: string;
  withoutAll: string;
  // The tabs of the file read offline, around the two squares and the arrow every product's tests draw.
  fileTabs: (flow: LooseTab) => LooseTab[];
  // The flags of a canvas view read as JSON; null for a product whose tabs are read another way, which tests its own.
  jsonView: string[] | null;
};

export const square = (id: string, label: string, x = 0): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
});

// The fake host, its items, and a pull file to read without one.
export function exportViewsKit<Io extends FakeIo, File, Tab extends FileTab>(
  f: ExportViewsFacts<Io, File, Tab>,
) {
  const { fakeIo, run, files, host: HOST, fields, fileTabs } = f;
  const { product, noun, collection } = f.item;
  const cliName = product.name;

  // `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command.

  type HostDoc = { name: string; tabs: LooseTab[]; status?: number };

  function host(docs: Record<string, HostDoc>, options: { limited?: number } = {}) {
    let limited = options.limited ?? 0;
    const route: Route = (_request, url) => {
      const path = url.pathname;
      if (path === '/api/capabilities')
        return Response.json({ apiBase: `${HOST}/api`, authEnabled: true, [`${noun}Format`]: 2 });
      if (path === '/api/teams') return Response.json({ teams: [] });
      if (path === `/api/${collection}`) {
        if (limited > 0) {
          limited -= 1;
          return Response.json({ error: 'rate_limited' }, { status: 429 });
        }
        return Response.json({
          [collection]: Object.entries(docs).map(([id, d]) => ({
            id,
            name: d.name,
            savedAt: NOW,
            ownerId: 'u',
          })),
        });
      }
      const m = new RegExp(`^/api/${collection}/([^/]+)(?:/tabs/([^/]+)(/render[.]svg)?)?$`).exec(
        path,
      );
      const doc = m ? docs[m[1]!] : undefined;
      if (!m || !doc) return undefined;
      if (doc.status) return Response.json({ error: 'forbidden' }, { status: doc.status });
      if (!m[2])
        return Response.json({
          [noun]: {
            id: m[1],
            name: doc.name,
            ...fields,
            tabs: doc.tabs.map((t, i) => ({
              id: t.id,
              name: t.name,
              orderIndex: i,
              ...(t.folder ? { folder: t.folder } : {}),
            })),
          },
        });
      const tab = doc.tabs.find((t) => t.id === m[2]);
      if (!tab) return undefined;
      if (m[3]) return new Response(`<svg data-tab="${tab.id}"/>`);
      const { folder: _f, ...plain } = tab;
      return new Response(JSON.stringify({ tab: plain }), { headers: { ETag: 'W/"5"' } });
    };
    return route;
  }

  async function cli(argv: string[], route: Route, io?: Io) {
    const used = io ?? fakeIo({ env: { [`${product.envPrefix}_TOKEN`]: TOKEN }, routes: [route] });
    const [o, e] = [used.out().length, used.err().length];
    const code = await run(argv, used);
    return { code, io: used, out: used.out().slice(o), err: used.err().slice(e) };
  }

  const link: Element = {
    id: 'link',
    type: 'arrow',
    from: { kind: 'free', x: 120, y: 30 },
    to: { kind: 'free', x: 200, y: 30 },
  };
  const flow: LooseTab = {
    id: 'flow-0001',
    name: 'Flow',
    elements: [square('web', 'Web app'), square('api', 'API', 200), link],
  };
  const docs: Record<string, HostDoc> = {
    'aaaa0001-doc': {
      name: 'Shop',
      tabs: [
        { ...flow, folder: 'Core' },
        { id: 'flow-0002', name: 'Flow', elements: [] },
      ],
    },
    'bbbb0002-doc': { name: 'Shop', tabs: [] },
    'cccc0003-doc': { name: 'Notes', tabs: [{ id: 'n1', name: 'N', elements: [] }] },
  };

  const file: File = {
    kind: `${cliName}.${noun}`,
    schemaVersion: 1,
    exportedAt: NOW,
    [noun]: {
      id: 'aaaa0001-doc',
      name: 'Shop',
      ...fields,
      tabs: fileTabs(flow),
    },
    [`${cliName}Sync`]: {
      host: HOST,
      pulledAt: NOW,
      tabs: { 'flow-0001': { rev: 9, hash: 'h', settingsHash: 's' } },
    },
  } as File;
  // No token and no host: nothing is read but the file.
  const offline = (argv: string[], text = files.text(file)) => {
    const io = fakeIo({ files: { [`shop.${cliName}.json`]: text } });
    return cli(argv, () => undefined, io);
  };

  return { HOST, host, cli, docs, file, offline };
}

export function describeExportViews<Io extends FakeIo, File, Tab extends FileTab>(
  f: ExportViewsFacts<Io, File, Tab>,
): void {
  const { counted, texts, drawn, unknownFormat, withoutAll, jsonView } = f;
  const { noun, collection } = f.item;
  const cliName = f.item.product.name;
  const names = texts.map((t) => t.format);
  const { host, cli, docs, offline } = exportViewsKit(f);

  describe('export --all', () => {
    it(`writes every ${noun} as the editor’s envelope by default, telling apart ${collection} of one name`, async () => {
      const { code, out, io } = await cli(['export', '--all', '--to', 'backup'], host(docs));
      expect(code).toBe(0);
      expect(out.trim().split('\n')).toEqual([
        `backup/shop-aaaa0001.${cliName}.json`,
        `backup/shop-bbbb0002.${cliName}.json`,
        `backup/notes.${cliName}.json`,
        `3 ${counted.many} · 3 files`,
      ]);
      const envelope = JSON.parse(
        io.fileMap.get(`backup/shop-aaaa0001.${cliName}.json`)!.data,
      ) as Record<string, unknown> & { kind: string };
      expect(envelope.kind).toBe(`${cliName}.${noun}`);
      expect((envelope[noun] as { tabs: unknown[] }).tabs[0]).toMatchObject({
        id: 'flow-0001',
        folder: 'Core',
      });
      expect(envelope).not.toHaveProperty(`${cliName}Sync`);
    });

    it(`writes each tab as ${drawn}, telling apart tabs of one name`, async () => {
      const one = { 'aaaa0001-doc': docs['aaaa0001-doc']! };
      const { out, io } = await cli(
        ['export', '--all', '--to', 'out', '--format', `svg, ${[...names, 'svg'].join(',')}`],
        host(one),
      );
      expect(out.trim().split('\n')).toEqual([
        ...['out/shop/flow-flow-0001', 'out/shop/flow-flow-0002'].flatMap((path) =>
          ['svg', ...texts.map((t) => t.extension)].map((extension) => `${path}.${extension}`),
        ),
        `1 ${counted.one} · ${2 * (1 + texts.length)} files`,
      ]);
      for (const { extension } of texts)
        expect(io.fileMap.get(`out/shop/flow-flow-0001.${extension}`)!.data).toContain('Web app');
    });

    it('waits out the rate limit, the host client first, and gives up after three more tries', async () => {
      const patient = await cli(
        ['export', '--all', '--to', 'b'],
        host({ 'cccc0003-doc': docs['cccc0003-doc']! }, { limited: 2 }),
      );
      expect(patient.code).toBe(0);
      // Two 429s the host client waits out itself (transport.ts); a fourth in a row is export's to wait a minute on.
      expect(patient.io.slept).toEqual([5_000, 15_000]);
      const longer = await cli(
        ['export', '--all', '--to', 'b'],
        host({ 'cccc0003-doc': docs['cccc0003-doc']! }, { limited: 4 }),
      );
      expect(longer.code).toBe(0);
      expect(longer.io.slept).toEqual([5_000, 15_000, 30_000, EXPORT_RATE_RETRY_MS]);
      expect((await cli(['export', '--all', '--to', 'b'], host(docs, { limited: 16 }))).code).toBe(
        6,
      );
    });

    it(`reports a ${noun} it cannot read and exports the rest, exiting with the failure`, async () => {
      const { code, out, err } = await cli(
        ['export', '--all', '--to', 'b'],
        host({
          ...docs,
          'dddd0004-doc': { name: 'Locked', tabs: [], status: 403 },
          'eeee0005-doc': { name: 'Also locked', tabs: [], status: 403 },
        }),
      );
      expect(code).toBe(4);
      expect(out).toContain(`3 ${counted.many} · 3 files`);
      expect(err).toContain('"Locked":');
    });

    it('needs --all and a known format', async () => {
      const without = await cli(['export', '--to', 'b'], host(docs));
      expect([without.code, without.err]).toEqual([2, expect.stringContaining(withoutAll)]);
      const unknown = await cli(
        ['export', '--all', '--to', 'b', '--format', `json,${unknownFormat}`],
        host(docs),
      );
      expect([unknown.code, unknown.err]).toEqual([
        2,
        expect.stringContaining(`unknown format ${unknownFormat}`),
      ]);
      expect((await cli(['export', '--all', '--to', 'b', '--format', ','], host(docs))).code).toBe(
        2,
      );
    });
  });

  describe('a pull file read offline', () => {
    it('lists its tabs and prints its overview, with the pulled revisions', async () => {
      const ls = await offline(['tab', 'ls', `shop.${cliName}.json`]);
      expect(ls.code).toBe(0);
      expect(ls.out).toContain('"Flow"');
      const overview = await offline([`${noun}`, 'view', `shop.${cliName}.json`]);
      expect(overview.code).toBe(0);
      expect(overview.out).toContain('Shop');
      expect(overview.out).toContain('rev 9');
      expect(overview.io.requests).toEqual([]);
    });

    it(`names a file that is not a pull file, and treats a missing one as a ${noun} name`, async () => {
      const broken = await offline(['tab', 'ls', `shop.${cliName}.json`], '{');
      expect([broken.code, broken.err]).toEqual([
        1,
        expect.stringContaining(`shop.${cliName}.json: not JSON`),
      ]);
      // A path that names no file is a item name, looked up on the host.
      const absent = await offline(['tab', 'ls', `gone.${cliName}.json`]);
      expect(absent.io.requests.length).toBeGreaterThan(0);
    });
  });

  if (!jsonView) return;

  describe('a pull file’s canvas tab read offline', () => {
    it('prints a tab’s views, its JSON and the plain tab, as the api would', async () => {
      const outline = await offline(['tab', 'view', `shop.${cliName}.json`]);
      expect(outline.out).toContain('"Web app"');
      expect(outline.out).toContain('rev 9');
      const json = await offline([
        'tab',
        'view',
        `shop.${cliName}.json`,
        '--view',
        ...jsonView,
        '--json',
      ]);
      expect(JSON.parse(json.out)).toHaveProperty('header');
      const raw = await offline(['tab', 'view', `shop.${cliName}.json`, '--raw']);
      expect(JSON.parse(raw.out)).toMatchObject({ id: 'flow-0001' });
      const shown = await offline([
        'tab',
        'view',
        `shop.${cliName}.json`,
        '--view',
        'show',
        '--ref',
        'web',
        '--budget',
        '400',
        '--style',
        '--all',
      ]);
      expect(shown.code).toBe(0);
      const found = await offline([
        'tab',
        'view',
        `shop.${cliName}.json`,
        '--tab',
        'Other',
        '--view',
        'find',
        '--text',
        'x',
        '--only',
        'web',
      ]);
      expect(found.code).not.toBe(2);
    });

    it('refuses a ref the tab lacks as the api does, and every verb that does not read', async () => {
      const missing = await offline([
        'tab',
        'view',
        `shop.${cliName}.json`,
        '--view',
        'show',
        '--ref',
        'nope',
      ]);
      expect(missing.code).toBe(3);
      const bad = await offline(['tab', 'view', `shop.${cliName}.json`, '--view', 'show']);
      expect([bad.code, bad.err]).toEqual([1, expect.stringContaining('view show needs ref')]);
      const find = await offline(['tab', 'view', `shop.${cliName}.json`, '--view', 'find']);
      expect([find.code, find.err]).toEqual([1, expect.stringContaining('view find needs q')]);
      const arrow = await offline(['tab', 'view', `shop.${cliName}.json`, '--only', 'link']);
      expect([arrow.code, arrow.err]).toEqual([
        1,
        expect.stringContaining('only takes an element, not an arrow'),
      ]);
      const write = await offline(['element', 'rm', `shop.${cliName}.json`, 'web']);
      expect([write.code, write.err]).toEqual([
        2,
        expect.stringContaining(`is a pull file: only ${noun} view, tab ls and tab view read it`),
      ]);
    });
  });
}
