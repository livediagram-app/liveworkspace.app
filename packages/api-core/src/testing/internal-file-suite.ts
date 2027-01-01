import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, ItemNoun, SqliteD1, TestElement, TestEnv, TestTab } from './bindings';

// An item as a file, for the Google Drive mirror (liveworkspace/docs/specs/020-google-drive): the export it writes to a
// Drive, and the import that makes a new item from one. The index is stood in for by the product's own mock.

/** The key the Drive mirror's requests carry. */
export const DRIVE_KEY = 'drive-key';
export const FILE_OWNER = 'user_ada';

type FileItem = { id: string; name: string; tabs: TestTab[]; [field: string]: unknown };
type Parsed =
  | { ok: true; envelope: { kind: string; exportedAt: number } & Record<string, unknown> }
  | { ok: false; failure: string };

export type InternalFileBindings = ItemNoun & {
  /** The product, as its packages and origin name it. */
  app: string;
  mimeType: string;
  /** What a test's item is called. */
  name: string;
  /** The api's cap on one tab. */
  MAX_TAB_BYTES: number;
  handleInternalItems: Bound<[request: Request, env: TestEnv], Promise<Response>>;
  sqliteD1: Bound<[base?: object], SqliteD1>;
  /** Puts an item in the store as its create writes it. */
  startItem: Bound<[db: SqliteD1, id: string, ownerId: string, name: string], unknown>;
  upsertTab: Bound<[env: TestEnv, itemId: string, tab: TestTab, order: number], Promise<unknown>>;
  parseEnvelope: Bound<[text: string], unknown>;
  /** The items the product's mocked index was asked to create, with who asked. */
  made: Record<string, unknown>[];
  /** An element the product draws, linked to a tab or not. */
  box: Bound<[id: string, link?: { kind: 'tab'; tabId: string }], TestElement>;
  /** Puts beside the two tabs what else the item keeps: a deck, or a plan's cards and Sheets. */
  fill: (db: SqliteD1, id: string) => unknown;
  /** What the file says of that. */
  checkEnvelope: (item: Record<string, unknown>, text: string) => void;
  /** What the item made from the file keeps of it: its own row, and its tabs' new ids in order. */
  checkImported: (
    db: SqliteD1,
    made: { id: string; meta: Record<string, unknown>; tabIds: string[] },
  ) => void;
  /** Whether the product draws charts, which can be linked to a liveplanner sheet. livehuddle and liveplanner have none
   *  of their own to link. */
  charts: boolean;
};

/** The item `A` with two tabs, the first linked to the second, and the ways to send it out and bring it back. */
export function internalFiles(f: InternalFileBindings) {
  const { box } = f;
  const store = f.store ?? f.item;

  async function arrange(env: object = {}) {
    const db = f.sqliteD1({ INDEX_KEY: 'index-key', DRIVE_KEY, ...env });
    const send = (method: string, path: string, init: { body?: unknown; etag?: string } = {}) =>
      f.handleInternalItems(
        new Request(`https://api.test/api/internal/items/${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${DRIVE_KEY}`,
            'Content-Type': 'application/json',
            ...(init.etag ? { 'If-None-Match': init.etag } : {}),
          },
          ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        }),
        db.env,
      );
    f.startItem(db, 'A', FILE_OWNER, f.name);
    const linked = box('b1', { kind: 'tab', tabId: 't2' });
    await f.upsertTab(db.env, 'A', { id: 't1', name: 'One', elements: [linked] }, 0);
    await f.upsertTab(db.env, 'A', { id: 't2', name: 'Two', elements: [box('b2')] }, 1);
    db.sql.prepare(`UPDATE ${store}_tabs SET folder = 'Later' WHERE tab_id = 't2'`).run();
    await f.fill(db, 'A');
    db.sql.prepare(`UPDATE ${store} SET saved_at = 1234 WHERE id = ?`).run('A');
    return { db, send };
  }

  async function exported() {
    const world = await arrange();
    const file = await (await world.send('GET', 'A/export?format=file')).text();
    return { ...world, file };
  }
  const copy = `${f.name} copy`;
  const body = (file: string) => ({ owner: FILE_OWNER, folderId: 'F1', name: copy, file });

  return { arrange, exported, copy, body };
}

export function describeInternalFile(f: InternalFileBindings): void {
  const { item, app, box } = f;
  const store = f.store ?? item;
  const kind = `${app}.${item}`;
  // Another product's file.
  const otherKind = app === 'livedesign' ? 'livediagram.document' : 'livedesign.design';
  const { arrange, exported, copy, body } = internalFiles(f);

  /** A file's envelope, or the test fails with why it did not parse. */
  const parse = (text: string) => {
    const parsed = f.parseEnvelope(text) as Parsed;
    if (!parsed.ok) throw new Error(parsed.failure);
    return { ...parsed.envelope, held: parsed.envelope[item] as FileItem };
  };

  describe('an item as a Drive file', () => {
    beforeEach(() => {
      f.made.length = 0;
    });
    afterEach(() => vi.restoreAllMocks());

    describe('GET /api/internal/items/:id/export?format=file', () => {
      it('answers the whole item as its envelope, stamped with its last save', async () => {
        const { send } = await arrange();
        const res = await send('GET', 'A/export?format=file');
        expect(res.status).toBe(200);
        expect(res.headers.get('Content-Type')).toBe(f.mimeType);
        expect(res.headers.get('ETag')).toBe('"1234"');
        const text = await res.text();
        const envelope = parse(text);
        expect(envelope.kind).toBe(kind);
        expect(envelope.exportedAt).toBe(1234);
        expect(envelope.held).toMatchObject({ id: 'A', name: f.name });
        expect(envelope.held.tabs.map((t) => [t.id, t.name, t.folder])).toEqual([
          ['t1', 'One', undefined],
          ['t2', 'Two', 'Later'],
        ]);
        f.checkEnvelope(envelope.held, text);
        // Unchanged content is byte-identical.
        expect(await (await send('GET', 'A/export?format=file')).text()).toBe(text);
      });

      it.runIf(f.charts)(
        'freezes a chart linked to a liveplanner sheet: its last values, and no link (pie-chart.md)',
        async () => {
          const { db, send } = await arrange();
          const chart = {
            ...box('c1'),
            shape: 'bar-chart',
            pieSlices: [{ label: 'Q1', value: 7 }],
            chartSheetSource: {
              app: 'liveplanner',
              itemId: 'plan_1',
              sheetId: 'sheet0001',
              range: { r1: 'r001', c1: 'c001', r2: 'r002', c2: 'c002' },
              itemName: 'Payroll',
              sheetName: 'Costs',
              a1: 'A1:B2',
              readAt: 5,
            },
          };
          await f.upsertTab(db.env, 'A', { id: 't2', name: 'Two', elements: [chart] }, 1);
          const text = await (await send('GET', 'A/export?format=file')).text();
          expect(text).not.toContain('Payroll');
          const frozen = parse(text)
            .held.tabs.flatMap((t) => t.elements ?? [])
            .find((e) => e.id === 'c1');
          expect(frozen?.pieSlices).toEqual([{ label: 'Q1', value: 7 }]);
          expect(frozen).not.toHaveProperty('chartSheetSource');
        },
      );

      it('answers 304 for the save the caller holds, and 404 for no item', async () => {
        const { send } = await arrange();
        const unchanged = await send('GET', 'A/export?format=file', { etag: '"1234"' });
        expect(unchanged.status).toBe(304);
        expect(unchanged.headers.get('ETag')).toBe('"1234"');
        expect((await send('GET', 'Z/export?format=file')).status).toBe(404);
      });
    });

    describe('POST /api/internal/items/import', () => {
      it('makes a new item for the owner from an exported file, with fresh ids and links re-pointed', async () => {
        const { db, send, file } = await exported();
        const res = await send('POST', 'import', { body: body(file) });
        expect(res.status).toBe(201);
        const { id } = await res.json<{ id: string }>();
        expect(id).not.toBe('A');
        expect(f.made).toEqual([
          {
            id,
            app,
            title: copy,
            folderId: 'F1',
            source: 'import',
            owner: FILE_OWNER,
          },
        ]);
        const meta = db.sql.prepare(`SELECT * FROM ${store} WHERE id = ?`).get(id) as Record<
          string,
          unknown
        >;
        expect(meta).toMatchObject({ name: copy, owner_id: FILE_OWNER });
        expect(meta.created_at).toBeGreaterThan(0);
        const tabs = db.sql
          .prepare(
            `SELECT t.id, t.name, dt.folder, t.data FROM ${store}_tabs dt JOIN tabs t ON t.id = dt.tab_id
          WHERE dt.${store}_id = ? ORDER BY dt.order_index`,
          )
          .all(id) as { id: string; name: string; folder: string | null; data: string }[];
        expect(tabs.map((t) => [t.name, t.folder])).toEqual([
          ['One', null],
          ['Two', 'Later'],
        ]);
        expect(tabs.map((t) => t.id)).not.toContain('t1');
        expect(tabs.map((t) => t.id)).not.toContain('t2');
        const [first] = (JSON.parse(tabs[0]!.data) as TestTab).elements;
        expect(first!.link).toEqual({ kind: 'tab', tabId: tabs[1]!.id });
        f.checkImported(db, { id, meta, tabIds: tabs.map((t) => t.id) });
        // The new item exports as its own file.
        const again = await send('GET', `${id}/export?format=file`);
        expect(again.status).toBe(200);
      });

      it('refuses a file of another kind, or one that does not parse, with nothing made', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { send, file } = await exported();
        const other = file.replace(`"${kind}"`, `"${otherKind}"`);
        for (const bad of [other, 'not json', `{"kind":"${kind}","schemaVersion":1}`]) {
          const res = await send('POST', 'import', { body: body(bad) });
          expect(res.status).toBe(400);
          expect(await res.json()).toEqual({ error: 'invalid_file' });
        }
        expect(f.made).toEqual([]);
      });

      it('refuses a tab past the tab cap as too large, with nothing made', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { send, file } = await exported();
        const envelope = JSON.parse(file) as Record<string, { tabs: TestTab[] }>;
        envelope[item]!.tabs[0]!.elements = [{ ...box('big'), label: 'x'.repeat(f.MAX_TAB_BYTES) }];
        const res = await send('POST', 'import', { body: body(JSON.stringify(envelope)) });
        expect(res.status).toBe(413);
        expect(await res.json()).toEqual({ error: 'too_large' });
        expect(f.made).toEqual([]);
      });

      it('is refused to the Drive key on any other door', async () => {
        const { send } = await arrange();
        expect((await send('DELETE', 'A')).status).toBe(401);
        expect((await send('POST', 'A/copy-to/B', { body: {} })).status).toBe(401);
      });
    });
  });
}
