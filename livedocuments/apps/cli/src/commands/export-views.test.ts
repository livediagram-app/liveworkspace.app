import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_ENVELOPE_KIND,
  articleFromMarkdown,
  pagesOf,
  withArticleFlow,
  withPageKindChosen,
  type ArrowElement,
  type ShapeElement,
  type Tab,
} from '@livedocuments/document';
import { run } from '../main';
import { pullFileText, type PullFile } from '../sync/pull-file';
import { fakeIo, NOW, TOKEN, type FakeIo, type Route } from '../testing/fake-io';
import { EXPORT_RATE_RETRY_MS } from './export';

// `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command.

const HOST = 'https://livedocuments.app';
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

type HostDoc = { name: string; tabs: (Tab & { folder?: string })[]; status?: number };

function host(docs: Record<string, HostDoc>, options: { limited?: number } = {}) {
  let limited = options.limited ?? 0;
  const route: Route = (_request, url) => {
    const path = url.pathname;
    if (path === '/api/capabilities')
      return Response.json({ apiBase: `${HOST}/api`, authEnabled: true, documentFormat: 2 });
    if (path === '/api/teams') return Response.json({ teams: [] });
    if (path === '/api/documents') {
      if (limited > 0) {
        limited -= 1;
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }
      return Response.json({
        documents: Object.entries(docs).map(([id, d]) => ({
          id,
          name: d.name,
          savedAt: NOW,
          ownerId: 'u',
        })),
      });
    }
    const m = /^\/api\/documents\/([^/]+)(?:\/tabs\/([^/]+)(\/render\.svg)?)?$/.exec(path);
    const doc = m ? docs[m[1]!] : undefined;
    if (!m || !doc) return undefined;
    if (doc.status) return Response.json({ error: 'forbidden' }, { status: doc.status });
    if (!m[2])
      return Response.json({
        document: {
          id: m[1],
          name: doc.name,
          presentation: null,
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

async function cli(argv: string[], route: Route, io?: FakeIo) {
  const used = io ?? fakeIo({ env: { LIVEDOCUMENTS_TOKEN: TOKEN }, routes: [route] });
  const [o, e] = [used.out().length, used.err().length];
  const code = await run(argv, used);
  return { code, io: used, out: used.out().slice(o), err: used.err().slice(e) };
}

const link: ArrowElement = {
  id: 'link',
  type: 'arrow',
  from: { kind: 'free', x: 120, y: 30 },
  to: { kind: 'free', x: 200, y: 30 },
};
const flow: Tab = {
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

describe('export --all', () => {
  it('writes every document as the editor’s envelope by default, telling apart documents of one name', async () => {
    const { code, out, io } = await cli(['export', '--all', '--to', 'backup'], host(docs));
    expect(code).toBe(0);
    expect(out.trim().split('\n')).toEqual([
      'backup/shop-aaaa0001.livedocuments.json',
      'backup/shop-bbbb0002.livedocuments.json',
      'backup/notes.livedocuments.json',
      '3 documents · 3 files',
    ]);
    const envelope = JSON.parse(
      io.fileMap.get('backup/shop-aaaa0001.livedocuments.json')!.data,
    ) as PullFile;
    expect(envelope.kind).toBe(DOCUMENT_ENVELOPE_KIND);
    expect(envelope.document.tabs[0]).toMatchObject({ id: 'flow-0001', folder: 'Core' });
    expect(envelope).not.toHaveProperty('livedocumentsSync');
  });

  it('writes each tab as SVG and Markdown, telling apart tabs of one name', async () => {
    const one = { 'aaaa0001-doc': docs['aaaa0001-doc']! };
    const { out, io } = await cli(
      ['export', '--all', '--to', 'out', '--format', 'svg, md,svg'],
      host(one),
    );
    expect(out.trim().split('\n')).toEqual([
      'out/shop/flow-flow-0001.svg',
      'out/shop/flow-flow-0001.md',
      'out/shop/flow-flow-0002.svg',
      'out/shop/flow-flow-0002.md',
      '1 document · 4 files',
    ]);
    expect(io.fileMap.get('out/shop/flow-flow-0001.md')!.data).toContain('Web app');
  });

  // An article's .md is its writing, as the editor's Export writes it, never the element outline, which holds no words.
  it('writes an article tab as its writing', async () => {
    const blank: Tab = { id: 'brief-0001', name: 'Brief', elements: [], templateChosen: true };
    const chosen = withPageKindChosen(blank, pagesOf(blank)[0]!.id, 'article', 'flow-a')!;
    const read = articleFromMarkdown('# Launch plan\n\nShip on **Friday**.');
    if (!('blocks' in read)) throw new Error('unread');
    const article = withArticleFlow(chosen, 'flow-a', { blocks: read.blocks });
    const { io } = await cli(
      ['export', '--all', '--to', 'out', '--format', 'md'],
      host({ 'dddd0004-doc': { name: 'Plans', tabs: [article] } }),
    );
    const md = io.fileMap.get('out/plans/brief.md')!.data;
    expect(md).toContain('# Launch plan');
    expect(md).toContain('Ship on **Friday**.');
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
    expect((await cli(['export', '--all', '--to', 'b'], host(docs, { limited: 16 }))).code).toBe(6);
  });

  it('reports a document it cannot read and exports the rest, exiting with the failure', async () => {
    const { code, out, err } = await cli(
      ['export', '--all', '--to', 'b'],
      host({
        ...docs,
        'dddd0004-doc': { name: 'Locked', tabs: [], status: 403 },
        'eeee0005-doc': { name: 'Also locked', tabs: [], status: 403 },
      }),
    );
    expect(code).toBe(4);
    expect(out).toContain('3 documents · 3 files');
    expect(err).toContain('"Locked":');
  });

  it('needs --all and a known format', async () => {
    const without = await cli(['export', '--to', 'b'], host(docs));
    expect([without.code, without.err]).toEqual([2, expect.stringContaining('add --all')]);
    const unknown = await cli(['export', '--all', '--to', 'b', '--format', 'json,gif'], host(docs));
    expect([unknown.code, unknown.err]).toEqual([2, expect.stringContaining('unknown format gif')]);
    expect((await cli(['export', '--all', '--to', 'b', '--format', ','], host(docs))).code).toBe(2);
  });
});

describe('a pull file read offline', () => {
  const file: PullFile = {
    kind: 'livedocuments.document',
    schemaVersion: 1,
    exportedAt: NOW,
    document: {
      id: 'aaaa0001-doc',
      name: 'Shop',
      presentation: null,
      tabs: [flow, { id: 'other-01', name: 'Other', elements: [] }],
    },
    livedocumentsSync: {
      host: HOST,
      pulledAt: NOW,
      tabs: { 'flow-0001': { rev: 9, hash: 'h', settingsHash: 's' } },
    },
  };
  // No token and no host: nothing is read but the file.
  const offline = (argv: string[], text = pullFileText(file)) => {
    const io = fakeIo({ files: { 'shop.livedocuments.json': text } });
    return cli(argv, () => undefined, io);
  };

  it('lists its tabs and prints its overview, with the pulled revisions', async () => {
    const ls = await offline(['tab', 'ls', 'shop.livedocuments.json']);
    expect(ls.code).toBe(0);
    expect(ls.out).toContain('"Flow"');
    const overview = await offline(['document', 'view', 'shop.livedocuments.json']);
    expect(overview.code).toBe(0);
    expect(overview.out).toContain('Shop');
    expect(overview.out).toContain('rev 9');
    expect(overview.io.requests).toEqual([]);
  });

  it('prints a tab’s views, its JSON and the plain tab, as the api would', async () => {
    const outline = await offline(['tab', 'view', 'shop.livedocuments.json']);
    expect(outline.out).toContain('"Web app"');
    expect(outline.out).toContain('rev 9');
    const json = await offline([
      'tab',
      'view',
      'shop.livedocuments.json',
      '--view',
      'layout',
      '--coarse',
      '--json',
    ]);
    expect(JSON.parse(json.out)).toHaveProperty('header');
    const raw = await offline(['tab', 'view', 'shop.livedocuments.json', '--raw']);
    expect(JSON.parse(raw.out)).toMatchObject({ id: 'flow-0001' });
    const shown = await offline([
      'tab',
      'view',
      'shop.livedocuments.json',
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
      'shop.livedocuments.json',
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
      'shop.livedocuments.json',
      '--view',
      'show',
      '--ref',
      'nope',
    ]);
    expect(missing.code).toBe(3);
    const bad = await offline(['tab', 'view', 'shop.livedocuments.json', '--view', 'show']);
    expect([bad.code, bad.err]).toEqual([1, expect.stringContaining('view show needs ref')]);
    const find = await offline(['tab', 'view', 'shop.livedocuments.json', '--view', 'find']);
    expect([find.code, find.err]).toEqual([1, expect.stringContaining('view find needs q')]);
    const arrow = await offline(['tab', 'view', 'shop.livedocuments.json', '--only', 'link']);
    expect([arrow.code, arrow.err]).toEqual([
      1,
      expect.stringContaining('only takes an element, not an arrow'),
    ]);
    const write = await offline(['element', 'rm', 'shop.livedocuments.json', 'web']);
    expect([write.code, write.err]).toEqual([
      2,
      expect.stringContaining('is a pull file: only document view, tab ls and tab view read it'),
    ]);
  });

  it('names a file that is not a pull file, and treats a missing one as a document name', async () => {
    const broken = await offline(['tab', 'ls', 'shop.livedocuments.json'], '{');
    expect([broken.code, broken.err]).toEqual([
      1,
      expect.stringContaining('shop.livedocuments.json: not JSON'),
    ]);
    // A path that names no file is a document name, looked up on the host.
    const absent = await offline(['tab', 'ls', 'gone.livedocuments.json']);
    expect(absent.io.requests.length).toBeGreaterThan(0);
  });
});
