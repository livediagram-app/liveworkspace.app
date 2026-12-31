import {
  type InternalFileBindings,
  FILE_OWNER,
  describeInternalFile,
  internalFiles,
} from '@liveworkspace/api-core/testing/internal-file-suite';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { MAX_TAB_BYTES } from '@livedesign/api-schema';

const { made, requestGrant } = vi.hoisted(() => ({
  made: [] as Record<string, unknown>[],
  requestGrant: vi.fn(),
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: (_env: unknown, caller: { personId: string }) => ({
    createItem: async (input: Record<string, unknown>) => {
      made.push({ ...input, owner: caller.personId });
      return { item: { id: input.id }, grant: {} };
    },
    deleteItem: async () => {},
  }),
  indexService: { requestGrant },
}));

import { createShape, parseDesignEnvelope, type ShapeElement, type Tab } from '@livedesign/design';
import { upsertTab } from '../db/tabs';
import { recordBlobs } from '../db/photo-blobs';
import { putComponent } from '../db/components';
import { readDesignFile } from '../design-room/design-file';
import { ACCOUNTS_ENV } from '../test-accounts';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';
import type { DesignEnv } from '../types';

// A design as a Drive file, over a store of its own and a stood-in index.

const box = (id: string, link?: { kind: 'tab'; tabId: string }): ShapeElement => ({
  ...createShape('square', 0, 0),
  id,
  ...(link ? { link } : {}),
});

const files = {
  item: 'design',
  app: 'livedesign',
  mimeType: 'application/vnd.livedesign+json',
  name: 'Logo',
  MAX_TAB_BYTES,
  handleInternalItems,
  sqliteD1,
  startItem: (db: { sql: DatabaseSync }, id: string, owner: string, name: string) =>
    db.sql
      .prepare(
        'INSERT INTO test_designs (id, owner_id, name, shareable, saved_at, created_at) VALUES (?, ?, ?, 0, 1, 1)',
      )
      .run(id, owner, name),
  upsertTab,
  parseEnvelope: parseDesignEnvelope,
  made,
  box,
  fill: (db: { sql: DatabaseSync }, id: string) =>
    db.sql
      .prepare('UPDATE design SET presentation = ? WHERE id = ?')
      .run(JSON.stringify({ decks: [{ slides: [{ id: 's', tabId: 't1', elementIds: [] }] }] }), id),
  // The kept deck is never served.
  checkEnvelope: (item: Record<string, unknown>, text: string) => {
    expect(item).not.toHaveProperty('presentation');
    expect(text).not.toContain('decks');
  },
  checkImported: (_db, { meta }) => expect(meta.presentation).toBeNull(),
  charts: true,
} satisfies InternalFileBindings;

describeInternalFile(files);

describe('the component library in a Drive file', () => {
  const { arrange } = internalFiles(files);
  // docs/specs/009-elements/components.md: the library rides in the file, so an import draws the instances.
  it('carries the component library, and an import of the file takes it', async () => {
    const { db, send } = await arrange();
    const main = {
      id: 'c1',
      name: 'Nav',
      width: 10,
      height: 10,
      elements: [box('e1') as ShapeElement],
      updatedAt: 3,
    };
    await putComponent(db.env as DesignEnv, main);
    const text = await (await send('GET', 'A/export?format=file')).text();
    const parsed = parseDesignEnvelope(text);
    if (!parsed.ok) throw new Error(parsed.failure);
    expect(parsed.envelope.design.components).toEqual([main]);
    const read = readDesignFile(text);
    if (!read.ok) throw new Error(read.failure);
    expect(read.content.copy.components).toEqual([main]);
    // A file without a library imports without one.
    const plain = readDesignFile(text.replace('"components"', '"retired"'));
    if (!plain.ok) throw new Error(plain.failure);
    expect(plain.content.copy).not.toHaveProperty('components');
  });
});

// docs/specs/031-photo/photo-store.md "Copies, duplicates and links": the file names its photos' blobs.
describe('a design with a photo page', () => {
  const { arrange, body } = internalFiles(files);
  const BLOB = 'A'.repeat(22);
  const GONE = 'B'.repeat(22);
  async function photoFile(env: object = {}) {
    const { db, send } = await arrange(env);
    const photo = { width: 10, height: 10, layers: [], preview: BLOB };
    const other = { width: 10, height: 10, layers: [], preview: GONE };
    const pages = ['p1', 'p2'].map((id) => ({ id, orientation: 'portrait', kind: 'photo' }));
    const tab = { id: 't1', name: 'One', elements: [], pages, photos: { p1: photo, p2: other } };
    await upsertTab(db.env as DesignEnv, 'A', tab as unknown as Tab, 0);
    await recordBlobs(
      db.env as DesignEnv,
      'A',
      't1',
      [{ id: BLOB, type: 'image/webp', size: 9 }],
      5,
    );
    const file = await (await send('GET', 'A/export?format=file')).text();
    const refsOf = async () => {
      const res = await send('POST', 'import', { body: body(file) });
      expect(res.status).toBe(201);
      const { id } = await res.json<{ id: string }>();
      return db.sql
        .prepare(
          `SELECT r.blob_id, r.content_type, r.byte_size FROM photo_blob_refs r
               JOIN design_tabs d ON d.tab_id = r.tab_id WHERE d.design_id = ?`,
        )
        .all(id)
        .map((row) => ({ ...(row as object) }));
    };
    return { refsOf };
  }

  it('brings the files its owner may still read, and only those the design holds', async () => {
    const { refsOf } = await photoFile();
    requestGrant.mockResolvedValue({ ok: true, grant: { level: 'edit', tabId: null } });
    expect(await refsOf()).toEqual([{ blob_id: BLOB, content_type: 'image/webp', byte_size: 9 }]);
    const caller = { kind: 'delegate', personId: FILE_OWNER, teams: [] };
    expect(requestGrant).toHaveBeenLastCalledWith(expect.anything(), caller, 'A', null);
  });

  it('asks as somebody in every space accounts has them in now, their own included, so their files come too', async () => {
    const { refsOf } = await photoFile(ACCOUNTS_ENV);
    const teams = [
      { id: 'my_user_ada', name: 'Ada’s Space', role: 'admin', own: true },
      { id: 'team_1', name: 'Crew', role: 'member' },
    ];
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ teams }));
    // As the index answers a space's design: only to someone named as in the space.
    requestGrant.mockImplementation(async (_env, caller: { teams: string[] }) =>
      caller.teams.includes('team_1')
        ? { ok: true, grant: { level: 'edit', tabId: null } }
        : { ok: false, status: 404, error: 'not_found' },
    );
    expect(await refsOf()).toHaveLength(1);
    expect(requestGrant.mock.lastCall![1]).toMatchObject({ teams: ['my_user_ada', 'team_1'] });
  });

  it('lands without them when its owner may not, or the index cannot say', async () => {
    const { refsOf } = await photoFile();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    requestGrant.mockResolvedValue({ ok: false, status: 404, error: 'not_found' });
    expect(await refsOf()).toEqual([]);
    requestGrant.mockResolvedValue({ ok: true, grant: { level: 'view', tabId: 'another' } });
    expect(await refsOf()).toEqual([]);
    requestGrant.mockRejectedValue(new Error('down'));
    expect(await refsOf()).toEqual([]);
    expect(warn).toHaveBeenCalledWith('[photo-blobs] import without files', { missing: 2 });
  });
});
