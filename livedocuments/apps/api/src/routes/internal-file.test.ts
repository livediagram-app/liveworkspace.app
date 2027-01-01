import {
  type InternalFileBindings,
  describeInternalFile,
} from '@liveworkspace/api-core/testing/internal-file-suite';
import type { DatabaseSync } from 'node:sqlite';
import { expect, vi } from 'vitest';
import { MAX_TAB_BYTES } from '@livedocuments/api-schema';

const { made, removed } = vi.hoisted(() => ({
  made: [] as Record<string, unknown>[],
  removed: [] as string[],
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: (_env: unknown, caller: { personId: string }) => ({
    createItem: async (input: { id: string }) => {
      made.push({ ...input, owner: caller.personId });
      return { item: { id: input.id }, grant: {} };
    },
    deleteItem: async (id: string) => void removed.push(id),
  }),
}));

import { parseDocumentEnvelope, type ShapeElement } from '@livedocuments/document';
import { upsertTab } from '../db/tabs';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';

// A document as a Drive file, over a store of its own and a stood-in index.

const box = (id: string, link?: { kind: 'tab'; tabId: string }): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  ...(link ? { link } : {}),
});

const files = {
  item: 'document',
  app: 'livedocuments',
  mimeType: 'application/vnd.livedocuments+json',
  name: 'Plan',
  MAX_TAB_BYTES,
  handleInternalItems,
  sqliteD1,
  startItem: (db: { sql: DatabaseSync }, id: string, owner: string, name: string) =>
    db.sql
      .prepare(
        'INSERT INTO test_documents (id, owner_id, name, saved_at, created_at) VALUES (?, ?, ?, 0, 1)',
      )
      .run(id, owner, name),
  upsertTab,
  parseEnvelope: parseDocumentEnvelope,
  made,
  box,
  fill: (db: { sql: DatabaseSync }, id: string) =>
    db.sql
      .prepare('UPDATE document SET presentation = ? WHERE id = ?')
      .run(
        JSON.stringify({ decks: [{ id: 'd', name: 'Deck', slides: [{ id: 's', tabId: 't1' }] }] }),
        id,
      ),
  checkEnvelope: (item: Record<string, unknown>) =>
    expect(item.presentation).toContain('"tabId":"t1"'),
  checkImported: (_db, { meta, tabIds }) =>
    expect(meta.presentation).toContain(`"tabId":"${tabIds[0]}"`),
  charts: true,
} satisfies InternalFileBindings;

describeInternalFile(files);
