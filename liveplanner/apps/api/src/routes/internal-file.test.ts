import {
  type InternalFileBindings,
  FILE_OWNER,
  describeInternalFile,
} from '@liveworkspace/api-core/testing/internal-file-suite';
import type { DatabaseSync } from 'node:sqlite';
import { expect, vi } from 'vitest';
import { MAX_TAB_BYTES } from '@liveplanner/api-schema';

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

import { defaultCatalogue, type Item } from '@liveplanner/items';
import { parseProjectEnvelope, type Element, type ProjectEnvelope } from '@liveplanner/project';
import type { SheetJson } from '@liveplanner/sheets';
import { insertItems } from '../db/items';
import { insertSheetStatements } from '../db/sheets';
import { upsertTab } from '../db/tabs';
import { setPlanItemTypes } from '../plan-room/plan-content';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';
import type { PlanEnv } from '../types';

// A plan as a Drive file, over a store of its own and a stood-in index.

const box = (id: string, link?: { kind: 'tab'; tabId: string }): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  ...(link ? { link } : {}),
});

const PERSON = { id: FILE_OWNER, name: 'Ada', color: '#123456' };

const card: Item = {
  id: 'card1',
  type: 'task',
  key: 3,
  rank: 'a0',
  fields: { title: 'Write it' },
  rev: 2,
  createdAt: 10,
  updatedAt: 20,
  createdBy: PERSON,
  updatedBy: PERSON,
};

const sheet: SheetJson = {
  id: 'sheet0001',
  tabId: 't2',
  title: 'Budget',
  layout: { rows: ['r001'], cols: ['c001'] },
  cells: [{ r: 'r001', c: 'c001', i: { n: 42 } }],
  rev: 0,
  createdAt: 5,
  updatedAt: 5,
  updatedBy: PERSON,
};

// The default types, the Task holding a card template (docs/specs/026-plan/item-types.md "Card templates").
const TEMPLATE = {
  id: 'tp-chore',
  name: 'Chore',
  fields: { title: 'Chore', checklist: [{ text: 'Do it', done: false }] },
};
const DEFAULTS = defaultCatalogue();
const CATALOGUE = {
  ...DEFAULTS,
  types: DEFAULTS.types.map((t) => (t.id === 'task' ? { ...t, templates: [TEMPLATE] } : t)),
};

const files = {
  item: 'project',
  store: 'plan',
  app: 'liveplanner',
  mimeType: 'application/vnd.liveplanner+json',
  name: 'Roadmap',
  MAX_TAB_BYTES,
  handleInternalItems,
  sqliteD1,
  startItem: (db: { sql: DatabaseSync }, id: string, owner: string, name: string) =>
    db.sql
      .prepare(
        'INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES (?, ?, ?, 0, 1, 1)',
      )
      .run(id, owner, name),
  upsertTab,
  parseEnvelope: parseProjectEnvelope,
  made,
  box,
  fill: async (db: { env: object }, id: string) => {
    const env = db.env as PlanEnv;
    await setPlanItemTypes(env, id, CATALOGUE);
    await insertItems(env, id, [card]);
    await env.PLAN_DB.batch(insertSheetStatements(env, id, sheet, 5));
  },
  checkEnvelope: (project: Record<string, unknown>) => {
    const held = project as Pick<ProjectEnvelope['project'], 'items' | 'itemTypes' | 'sheets'>;
    expect(held.items?.map((i) => [i.id, i.key])).toEqual([['card1', 3]]);
    expect(held.itemTypes?.types.find((t) => t.id === 'task')?.templates).toEqual([TEMPLATE]);
    expect(held.sheets?.map((s) => [s.id, s.tabId, s.title])).toEqual([
      ['sheet0001', 't2', 'Budget'],
    ]);
  },
  checkImported: (db, { id, meta, tabIds }) => {
    expect(meta.items_next_key).toBe(4);
    // The card types came along, the Task's card template with them.
    const { types } = JSON.parse(meta.item_types as string) as {
      types: { id: string; templates?: unknown }[];
    };
    expect(types.find((t) => t.id === 'task')?.templates).toEqual([TEMPLATE]);
    // The card and the Sheet came along, the Sheet on the copied tab.
    expect(db.sql.prepare('SELECT id, item_key FROM items WHERE plan_id = ?').all(id)).toEqual([
      { id: 'card1', item_key: 3 },
    ]);
    expect(
      db.sql.prepare('SELECT id, tab_id, title, cell_count FROM sheets WHERE plan_id = ?').all(id),
    ).toEqual([{ id: 'sheet0001', tab_id: tabIds[1], title: 'Budget', cell_count: 1 }]);
  },
  charts: false,
} satisfies InternalFileBindings;

describeInternalFile(files);
