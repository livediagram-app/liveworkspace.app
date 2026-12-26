import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiagramSources } from '@livediagram/document';
import { upsertTab } from '../db/tabs';
import { sqliteD1, testDocument, type SqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';
import { box, call, documentWith, grantAt } from './tab-save-test-kit';

// "Who reads the files' text" (docs/specs/027-repositories/diagram-sources.md): a tab drawn from files hands its files'
// text to its Editors alone. Everyone else reads each file's name and fingerprint, a copy they make carries no more,
// and nothing saved from what they read replaces the record as stored.

const TEXT = 'image: registry.internal/acme';
const RECORD: DiagramSources = {
  bridge: 'infra',
  files: [{ name: 'compose.yml', format: 'compose', hash: 'abcd1234', text: TEXT }],
  readAt: 7,
  nodes: { web: { el: 'a', label: 'a', note: 'drawn note' } },
  edges: {},
};

afterEach(() => vi.restoreAllMocks());

async function drawnTab(): Promise<SqliteD1> {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  const db = await documentWith([box('a')]);
  db.sql
    .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
    .run(JSON.stringify({ elements: [box('a')], sources: RECORD }));
  return db;
}

type Read = { sources?: DiagramSources; elements: unknown[] };
const recordIn = (db: SqliteD1, id = 't1') =>
  (JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(id)!.data as string) as Read)
    .sources;
const visitor = (level: 'view' | 'participate' | 'edit') => ({
  visitor: { owner: 'user_carol', grant: grantAt(level) },
});
async function read(db: SqliteD1, level?: 'view' | 'participate' | 'edit'): Promise<Read> {
  const res = await call(db, 'GET', '/api/documents/D/tabs/t1', level ? visitor(level) : {});
  expect(res.status).toBe(200);
  return (await res.json<{ tab: Read }>()).tab;
}

describe('the tab read', () => {
  it.each(['view', 'participate'] as const)('hands a %s the names and fingerprints', async (l) => {
    const { sources } = await read(await drawnTab(), l);
    expect(sources!.files).toEqual([{ name: 'compose.yml', format: 'compose', hash: 'abcd1234' }]);
    // Nor what the files said of a box that no longer says it.
    expect(JSON.stringify(sources)).not.toContain('drawn note');
  });

  it('hands an Editor and the owner the record whole', async () => {
    const db = await drawnTab();
    expect((await read(db, 'edit')).sources).toEqual(RECORD);
    expect((await read(db)).sources).toEqual(RECORD);
  });
});

describe('a write made from what a Viewer read', () => {
  it('keeps the stored record on a save', async () => {
    const db = await drawnTab();
    const copy = await read(db, 'view');
    const res = await call(db, 'PUT', '/api/documents/D/tabs/t1', {
      body: { ...copy, elements: [box('a', 'Renamed')] },
      ...visitor('edit'),
    });
    expect(res.status).toBe(200);
    expect(recordIn(db)).toEqual(RECORD);
    expect((await read(db)).elements).toMatchObject([{ label: 'Renamed' }]);
  });

  it('keeps the stored record on an offline sync', async () => {
    const db = await drawnTab();
    const copy = await read(db, 'view');
    const res = await call(db, 'POST', '/api/documents', {
      body: { id: 'D', name: 'Board', tabs: [copy] },
    });
    expect(res.status).toBe(201);
    expect(recordIn(db)).toEqual(RECORD);
  });

  it('starts a new document with the record as read, unmarked', async () => {
    const db = await drawnTab();
    const copy = { ...(await read(db, 'view')), id: 't9' };
    const res = await call(db, 'POST', '/api/documents', {
      body: { id: 'E', name: 'Mine', tabs: [copy] },
    });
    expect(res.status).toBe(201);
    expect(recordIn(db, 't9')!.files[0]!.text).toBeUndefined();
    expect(recordIn(db, 't9')).not.toHaveProperty('heldBack');
  });
});

describe('a copy', () => {
  const USER = 'user_ada';
  async function copyAs(copier: Record<string, unknown>) {
    const db = sqliteD1({ INDEX_KEY: 'k' });
    testDocument(db, 'A', USER, { name: 'Plan' });
    await upsertTab(
      db.env,
      'A',
      { id: 't1', name: 'Tab 1', elements: [box('a')], sources: RECORD },
      0,
    );
    const res = await handleInternalItems(
      new Request('https://api.test/api/internal/items/A/copy-to/B', {
        method: 'POST',
        headers: { Authorization: 'Bearer k', 'Content-Type': 'application/json' },
        body: JSON.stringify(copier),
      }),
      db.env,
      () => {},
    );
    expect(res.status).toBe(201);
    const { id } = db.sql
      .prepare("SELECT tab_id AS id FROM document_tabs WHERE document_id = 'B'")
      .get() as { id: string };
    return recordIn(db, id)!;
  }

  it('keeps the text for the owner and for an Editor', async () => {
    expect(await copyAs({ by: USER, level: 'edit' })).toEqual(RECORD);
    expect(await copyAs({ by: 'user_cy', level: 'edit' })).toEqual(RECORD);
  });

  it.each([['view'], ['participate'], [undefined]])(
    'carries names and fingerprints for a copier at level %s',
    async (level) => {
      const sources = await copyAs({ by: 'user_cy', code: 'LINK1', level });
      expect(sources).toEqual({
        ...RECORD,
        files: [{ name: 'compose.yml', format: 'compose', hash: 'abcd1234' }],
        nodes: { web: { el: 'a', label: 'a' } },
      });
    },
  );
});
