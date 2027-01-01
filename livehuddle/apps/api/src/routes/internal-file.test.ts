import {
  type InternalFileBindings,
  describeInternalFile,
} from '@liveworkspace/api-core/testing/internal-file-suite';
import type { DatabaseSync } from 'node:sqlite';
import { expect, it, vi } from 'vitest';
import { MAX_TAB_BYTES } from '@livehuddle/api-schema';

const { made, removed } = vi.hoisted(() => ({
  made: [] as {
    id: string;
    app: string;
    title?: string;
    folderId?: string | null;
    source?: string;
  }[],
  removed: [] as string[],
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: (_env: unknown, caller: { personId: string }) => ({
    createItem: async (input: (typeof made)[number]) => {
      made.push({ ...input, owner: caller.personId } as (typeof made)[number]);
      return { item: { id: input.id }, grant: {} };
    },
    deleteItem: async (id: string) => void removed.push(id),
  }),
}));

import { parseDocumentEnvelope, type ShapeElement } from '@livehuddle/document';
import { upsertTab } from '../db/tabs';
import { DOCUMENT_FILE_FORMAT } from '../document-room/document-file';
import { sqliteD1, testDocument, type SqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';

// A document as a Drive file, over a store of its own and a stood-in index.

const box = (id: string, link?: { kind: 'tab'; tabId: string }): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'signpost',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  ...(link ? { link } : {}),
});

const files = {
  item: 'document',
  app: 'livehuddle',
  mimeType: DOCUMENT_FILE_FORMAT.mimeType,
  name: 'Plan',
  MAX_TAB_BYTES,
  handleInternalItems,
  sqliteD1,
  startItem: (db: SqliteD1, id: string, owner: string, name: string) =>
    testDocument(db, id, owner, { name }),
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
  charts: false,
} satisfies InternalFileBindings;

describeInternalFile(files);

it("answers in livehuddle's own Drive format", () => {
  expect(DOCUMENT_FILE_FORMAT).toEqual({
    app: 'livehuddle',
    kind: 'livehuddle.document',
    mimeType: 'application/vnd.livehuddle+json',
    extension: '.livehuddle',
  });
});
