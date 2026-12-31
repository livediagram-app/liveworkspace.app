import {
  type InternalFileBindings,
  describeInternalFile,
  internalFiles,
} from '@liveworkspace/api-core/testing/internal-file-suite';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { MAX_TAB_BYTES } from '@livesites/api-schema';

const { made } = vi.hoisted(() => ({
  made: [] as Record<string, unknown>[],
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
}));

import { createShape, parseSiteEnvelope, type ShapeElement } from '@livesites/design';
import { upsertTab } from '../db/tabs';
import { putComponent } from '../db/components';
import { readSiteFile } from '../site-room/site-file';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';
import type { SiteEnv } from '../types';

// A site as a Drive file, over a store of its own and a stood-in index.

const box = (id: string, link?: { kind: 'tab'; tabId: string }): ShapeElement => ({
  ...createShape('square', 0, 0),
  id,
  ...(link ? { link } : {}),
});

const files = {
  item: 'site',
  app: 'livesites',
  mimeType: 'application/vnd.livesites+json',
  name: 'Logo',
  MAX_TAB_BYTES,
  handleInternalItems,
  sqliteD1,
  startItem: (db: { sql: DatabaseSync }, id: string, owner: string, name: string) =>
    db.sql
      .prepare(
        'INSERT INTO test_sites (id, owner_id, name, shareable, saved_at, created_at) VALUES (?, ?, ?, 0, 1, 1)',
      )
      .run(id, owner, name),
  upsertTab,
  parseEnvelope: parseSiteEnvelope,
  made,
  box,
  fill: (db: { sql: DatabaseSync }, id: string) =>
    db.sql
      .prepare('UPDATE site SET presentation = ? WHERE id = ?')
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
    await putComponent(db.env as SiteEnv, main);
    const text = await (await send('GET', 'A/export?format=file')).text();
    const parsed = parseSiteEnvelope(text);
    if (!parsed.ok) throw new Error(parsed.failure);
    expect(parsed.envelope.site.components).toEqual([main]);
    const read = readSiteFile(text);
    if (!read.ok) throw new Error(read.failure);
    expect(read.content.copy.components).toEqual([main]);
    // A file without a library imports without one.
    const plain = readSiteFile(text.replace('"components"', '"retired"'));
    if (!plain.ok) throw new Error(plain.failure);
    expect(plain.content.copy).not.toHaveProperty('components');
  });
});
