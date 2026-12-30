// items: a project's item store (docs/specs/026-plan/items.md, blueprint item-store.md
// "Data and persistence"). Every write raises the project's `items_rev` in the same batch, so the
// room op carries one store revision per write; an update is guarded by the item's own `rev`.

import { ANONYMISED_NAME, ANONYMISED_PERSON } from '@liveworkspace/index-app';
import { isSafeColourValue } from '@liveplanner/project';
import {
  PLAN_FIELDS_BYTES,
  STATUS_SINCE_FIELD,
  mayHoldOwnerIds,
  publicPersonId,
  withPublicPeople,
  type Item,
  type ItemFields,
  type ItemPerson,
  type RankedItem,
} from '@liveplanner/items';
import type { PlanEnv } from '../types';
import { clearTakenStatements, takeStatement } from '../plan-room/taken-writes';

type ItemRow = {
  id: string;
  type: string;
  item_key: number;
  rank: string;
  fields: string;
  rev: number;
  created_at: number;
  updated_at: number;
  created_by: string;
  updated_by: string;
};

const COLUMNS =
  'id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by';

const UNKNOWN_PERSON: ItemPerson = { id: '', name: 'Someone', color: '#94a3b8' };

// A closed account as a card names them (items.md "Created and Last Edited"), written by anonymisePlan.
export const ANONYMISED_ITEM_PERSON: ItemPerson = {
  id: ANONYMISED_PERSON,
  name: ANONYMISED_NAME,
  color: '#94a3b8',
};

function parsePerson(text: string): ItemPerson {
  // An older anonymising wrote the bare word, not a person: it still reads Deleted account.
  if (text === ANONYMISED_PERSON) return ANONYMISED_ITEM_PERSON;
  try {
    const p = JSON.parse(text) as Partial<ItemPerson>;
    // A colour stored before participant colours were checked is read as none (unsafe-colours.ts).
    return typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      typeof p.color === 'string' &&
      isSafeColourValue(p.color)
      ? {
          id: publicPersonId(p.id),
          name: p.name,
          color: p.color,
          ...(p.via === 'github' ? { via: p.via } : {}),
        }
      : UNKNOWN_PERSON;
  } catch {
    return UNKNOWN_PERSON;
  }
}

function parseFields(text: string): Item['fields'] {
  try {
    const f: unknown = JSON.parse(text);
    if (!f || typeof f !== 'object' || Array.isArray(f)) return {};
    // A person stored before card writes were checked (@liveplanner/items publicPersonId) reads as every other is.
    const fields = f as Item['fields'];
    return mayHoldOwnerIds(text) ? withPublicPeople(fields) : fields;
  } catch {
    return {};
  }
}

// A stored row's person column with an owner id in it made public (a bare one, from before cards held a person, reads
// as nobody, as parsePerson reads it).
const publicPersonText = (text: string): string =>
  mayHoldOwnerIds(text) || !text.startsWith('{') ? JSON.stringify(parsePerson(text)) : text;

/** An item's row as a copy made by anyone but the plan's owner carries it: every person on it under a public id, as
 *  every read answers it (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"). Text naming no owner id is
 *  passed as it is. */
export function publicItemRow(row: Record<string, unknown>): Record<string, unknown> {
  const fields = String(row.fields);
  return {
    ...row,
    ...(mayHoldOwnerIds(fields) ? { fields: JSON.stringify(parseFields(fields)) } : {}),
    created_by: publicPersonText(String(row.created_by)),
    updated_by: publicPersonText(String(row.updated_by)),
  };
}

function itemFromRow(row: ItemRow): Item {
  return {
    id: row.id,
    type: row.type,
    key: row.item_key,
    rank: row.rank,
    fields: parseFields(row.fields),
    rev: row.rev,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: parsePerson(row.created_by),
    updatedBy: parsePerson(row.updated_by),
  };
}

// `bytes`: every card's stored fields together (plan.items_bytes, kept by triggers: plan-room/items-bytes-schema.ts).
type ItemStoreHead = { rev: number; nextKey: number; count: number; bytes: number };

export async function getItemStoreHead(env: PlanEnv, projectId: string): Promise<ItemStoreHead> {
  const row = await env.PLAN_DB.prepare(
    `SELECT d.items_rev AS rev, d.items_next_key AS next_key, d.items_bytes AS bytes,
            (SELECT COUNT(*) FROM items i WHERE i.plan_id = d.id) AS count
       FROM plan d WHERE d.id = ?`,
  )
    .bind(projectId)
    .first<{ rev: number; next_key: number; count: number; bytes: number }>();
  return {
    rev: row?.rev ?? 0,
    nextKey: row?.next_key ?? 1,
    count: row?.count ?? 0,
    bytes: row?.bytes ?? 0,
  };
}

// The plan fields budget (docs/specs/026-plan/items.md "Limits", blueprint item-store.md "Performance and limits").
// A card's fields as the store keeps them, in UTF-8 bytes: what the triggers count (length(CAST(fields AS BLOB))).
export function storedFieldsBytes(fields: ItemFields | Record<string, unknown>): number {
  return new TextEncoder().encode(JSON.stringify(fields)).length;
}

// How many bytes `writes` add to the plan: each card's new fields less its old (none for a create). A change of column
// is not counted (its status and status-since taken as they were): a status is a short name, so moving a card on a full
// plan is never refused.
export function fieldsGrowth(writes: readonly { before: Item | null; next: Item }[]): number {
  let growth = 0;
  for (const { before, next } of writes) {
    if (!before) {
      growth += storedFieldsBytes(next.fields);
      continue;
    }
    if (before.fields === next.fields) continue;
    // JSON.stringify leaves out a key whose value is undefined, as the stored card does a missing one.
    const kept: Record<string, unknown> = {
      ...next.fields,
      status: before.fields.status,
      [STATUS_SINCE_FIELD]: before.fields[STATUS_SINCE_FIELD],
    };
    growth += storedFieldsBytes(kept) - storedFieldsBytes(before.fields);
  }
  return growth;
}

// Whether growing a plan holding `bytes` by `growth` passes the budget. A write that adds nothing, or shrinks the
// plan, never does, so a plan already past it can still be trimmed.
export function passesPlanBudget(bytes: number, growth: number): boolean {
  return growth > 0 && bytes + growth > PLAN_FIELDS_BYTES;
}

// Whether `growth` more bytes would take the plan past its budget: the head's total is read only for a write that
// grows the plan.
export async function planFullFor(
  env: PlanEnv,
  projectId: string,
  growth: number,
): Promise<boolean> {
  if (growth <= 0) return false;
  const row = await env.PLAN_DB.prepare(`SELECT items_bytes AS bytes FROM plan WHERE id = ?`)
    .bind(projectId)
    .first<{ bytes: number }>();
  return passesPlanBudget(row?.bytes ?? 0, growth);
}

// The store's revision alone: what a read needs, without the head's count.
export async function getItemsRev(env: PlanEnv, projectId: string): Promise<number> {
  const row = await env.PLAN_DB.prepare(`SELECT items_rev AS rev FROM plan WHERE id = ?`)
    .bind(projectId)
    .first<{ rev: number }>();
  return row?.rev ?? 0;
}

export async function listItems(env: PlanEnv, projectId: string): Promise<Item[]> {
  const res = await env.PLAN_DB.prepare(`SELECT ${COLUMNS} FROM items WHERE plan_id = ?`)
    .bind(projectId)
    .all<ItemRow>();
  return (res.results ?? []).map(itemFromRow);
}

// A page of the cards in id order, from the one after `after`.
export async function listItemsAfter(
  env: PlanEnv,
  projectId: string,
  after: string,
  limit: number,
): Promise<Item[]> {
  const res = await env.PLAN_DB.prepare(
    `SELECT ${COLUMNS} FROM items WHERE plan_id = ? AND id > ? ORDER BY id LIMIT ?`,
  )
    .bind(projectId, after, limit)
    .all<ItemRow>();
  return (res.results ?? []).map(itemFromRow);
}

// Every card as ranking needs it (`RankedItem`): id, key, rank and status, the status read by SQLite, so no card's
// fields are parsed. For a write that only places cards among the others: a create, a move.
// Nested, because only a CASE is sure to stop at its first true branch: fields that are not JSON (the table's
// triggers refuse them, so none should be stored) never reach json_type, which would throw and fail the read.
const STATUS_TEXT = `CASE WHEN json_valid(fields) THEN
  CASE WHEN json_type(fields, '$.status') = 'text' THEN json_extract(fields, '$.status') END END`;

export async function listItemPlaces(env: PlanEnv, projectId: string): Promise<RankedItem[]> {
  const res = await env.PLAN_DB.prepare(
    `SELECT id, item_key, rank, ${STATUS_TEXT} AS status FROM items WHERE plan_id = ?`,
  )
    .bind(projectId)
    .all<{ id: string; item_key: number; rank: string; status: string | null }>();
  return (res.results ?? []).map((row) => {
    const fields: ItemFields = {};
    if (row.status !== null) fields['status'] = row.status;
    return { id: row.id, key: row.item_key, rank: row.rank, fields };
  });
}

export async function readItem(env: PlanEnv, projectId: string, id: string): Promise<Item | null> {
  const row = await env.PLAN_DB.prepare(`SELECT ${COLUMNS} FROM items WHERE plan_id = ? AND id = ?`)
    .bind(projectId, id)
    .first<ItemRow>();
  return row ? itemFromRow(row) : null;
}

// The items of `ids` that exist, in no set order: one query however many (the ids as one JSON parameter).
export async function readItems(env: PlanEnv, projectId: string, ids: string[]): Promise<Item[]> {
  const res = await env.PLAN_DB.prepare(
    `SELECT ${COLUMNS} FROM items WHERE plan_id = ? AND id IN (SELECT value FROM json_each(?))`,
  )
    .bind(projectId, JSON.stringify(ids))
    .all<ItemRow>();
  return (res.results ?? []).map(itemFromRow);
}

// The cards whose fields name `id` anywhere (a merge's links, docs/specs/026-plan/items.md "Merging cards"): the id
// as a JSON string, so a card id inside a longer one never matches. The caller reads which field holds it.
export async function readItemsMentioning(
  env: PlanEnv,
  projectId: string,
  id: string,
): Promise<Item[]> {
  const res = await env.PLAN_DB.prepare(
    `SELECT ${COLUMNS} FROM items WHERE plan_id = ? AND instr(fields, ?) > 0`,
  )
    .bind(projectId, JSON.stringify(id))
    .all<ItemRow>();
  return (res.results ?? []).map(itemFromRow);
}

// Every card write raises the store's rev and marks the project saved (`saved_at`), as a tab write does: a card is
// part of the project, so the Explorer's "Updated" line, its snapshot (docs/specs/006-project/project-snapshots.md:
// a board draws its cards) both follow it. Both in the projects statement the write runs anyway.
const SAVED = 'saved_at = MAX(saved_at, ?)';

function bumpRev(env: PlanEnv, projectId: string, nextKey?: number): D1PreparedStatement {
  const now = Date.now();
  return nextKey === undefined
    ? env.PLAN_DB.prepare(
        `UPDATE plan SET items_rev = items_rev + 1, ${SAVED} WHERE id = ? RETURNING items_rev`,
      ).bind(now, projectId)
    : env.PLAN_DB.prepare(
        `UPDATE plan SET items_rev = items_rev + 1, items_next_key = MAX(items_next_key, ?), ${SAVED}
          WHERE id = ? RETURNING items_rev`,
      ).bind(nextKey, now, projectId);
}

function insertStatement(env: PlanEnv, projectId: string, item: Item): D1PreparedStatement {
  return env.PLAN_DB.prepare(
    `INSERT INTO items (plan_id, ${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    projectId,
    item.id,
    item.type,
    item.key,
    item.rank,
    JSON.stringify(item.fields),
    item.rev,
    item.createdAt,
    item.updatedAt,
    JSON.stringify(item.createdBy),
    JSON.stringify(item.updatedBy),
  );
}

// A made item as the row a chunked insert reads (plan-room/plan-content.ts insertItemRowsStatements): a whole
// import's cards, written as a copy's items are.
export function itemRowOf(item: Item): ItemRow {
  return {
    id: item.id,
    type: item.type,
    item_key: item.key,
    rank: item.rank,
    fields: JSON.stringify(item.fields),
    rev: item.rev,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
    created_by: JSON.stringify(item.createdBy),
    updated_by: JSON.stringify(item.updatedBy),
  };
}

// The store's rev raised (and its next key past `nextKey`), answering the new rev: for a write that inserts its own
// rows (a whole import, one per relayed part).
export const bumpRevStatement = bumpRev;

export function revOf(result: D1Result | undefined): number {
  const row = (result?.results as { items_rev?: number }[] | undefined)?.[0];
  return row?.items_rev ?? 0;
}

// Inserts new items (their keys already chosen) and returns the store's new rev. Throws on a
// primary-key or key collision; the caller maps it to 409. `also` runs in the same batch, after the inserts (a repeat's
// settled day, plan-room/card-repeats.ts), so it lands only with them.
export async function insertItems(
  env: PlanEnv,
  projectId: string,
  items: Item[],
  also: D1PreparedStatement[] = [],
): Promise<number> {
  const maxKey = Math.max(...items.map((i) => i.key));
  const results = await env.PLAN_DB.batch([
    bumpRev(env, projectId, maxKey + 1),
    ...items.map((i) => insertStatement(env, projectId, i)),
    ...also,
  ]);
  return revOf(results[0]);
}

// Writes `next` over the row stored at `expectedRev`. Returns the store's new rev, or null when
// the row moved on (or went) since it was read. `sendId`: the write's name, noted as taken with it (taken-writes.ts).
export async function updateItemAtRev(
  env: PlanEnv,
  projectId: string,
  next: Item,
  expectedRev: number,
  sendId?: string,
): Promise<number | null> {
  const results = await env.PLAN_DB.batch([
    updateAtRevStatement(env, projectId, next, expectedRev),
    // Raises the store rev only when the guarded update landed.
    env.PLAN_DB.prepare(
      `UPDATE plan SET items_rev = items_rev + 1, ${SAVED}
        WHERE id = ? AND changes() > 0 RETURNING items_rev`,
    ).bind(Date.now(), projectId),
    // The raise above changed the plan only when the update landed, so its own change says the same here.
    ...(sendId
      ? [
          takeStatement(env, projectId, [{ sendId, part: next.id }]),
          ...clearTakenStatements(env, projectId),
        ]
      : []),
  ]);
  if ((results[0]?.meta?.changes ?? 0) === 0) return null;
  return revOf(results[1]);
}

// Writes each `next` over its row stored at `expectedRev`, in one batch with one rev raise. Returns the store's
// new rev and the ids that landed; an id missing from `landed` moved on (or went) since it was read. The rev is
// raised even when none landed: the caller then retries, and a collaborator who saw the gap refetches. `sendIds`: the
// names of the writes that made `next`, noted as taken with it (taken-writes.ts).
export async function updateItemsAtRev(
  env: PlanEnv,
  projectId: string,
  writes: { next: Item; expectedRev: number; sendIds?: readonly string[] }[],
): Promise<{ rev: number; landed: Set<string> }> {
  const statements: D1PreparedStatement[] = [];
  // Where each write's update sits in the batch: its note, when it has one, runs straight after it.
  const at = writes.map((w) => {
    statements.push(updateAtRevStatement(env, projectId, w.next, w.expectedRev));
    const index = statements.length - 1;
    if (w.sendIds?.length)
      statements.push(
        takeStatement(
          env,
          projectId,
          w.sendIds.map((sendId) => ({ sendId, part: w.next.id })),
        ),
      );
    return index;
  });
  statements.push(bumpRev(env, projectId));
  const raised = statements.length - 1;
  if (writes.some((w) => w.sendIds?.length))
    statements.push(...clearTakenStatements(env, projectId));
  const results = await env.PLAN_DB.batch(statements);
  const landed = new Set(
    writes.filter((_, i) => (results[at[i]!]?.meta?.changes ?? 0) > 0).map((w) => w.next.id),
  );
  return { rev: revOf(results[raised]), landed };
}

function updateAtRevStatement(
  env: PlanEnv,
  projectId: string,
  next: Item,
  expectedRev: number,
): D1PreparedStatement {
  return env.PLAN_DB.prepare(
    `UPDATE items SET type = ?, rank = ?, fields = ?, rev = ?, updated_at = ?, updated_by = ?
      WHERE plan_id = ? AND id = ? AND rev = ?`,
  ).bind(
    next.type,
    next.rank,
    JSON.stringify(next.fields),
    next.rev,
    next.updatedAt,
    JSON.stringify(next.updatedBy),
    projectId,
    next.id,
    expectedRev,
  );
}

// Returns the store's new rev and the item as it was deleted (its comments retract from History,
// docs/specs/013-workspace/history.md), or null when there was no such item. The item is read
// by the delete itself, so a comment written a moment before cannot slip between a read and it.
export async function deleteItemRow(
  env: PlanEnv,
  projectId: string,
  id: string,
): Promise<{ rev: number; item: Item } | null> {
  const results = await env.PLAN_DB.batch([
    env.PLAN_DB.prepare(`DELETE FROM items WHERE plan_id = ? AND id = ? RETURNING ${COLUMNS}`).bind(
      projectId,
      id,
    ),
    env.PLAN_DB.prepare(
      `UPDATE plan SET items_rev = items_rev + 1, ${SAVED}
        WHERE id = ? AND changes() > 0 RETURNING items_rev`,
    ).bind(Date.now(), projectId),
  ]);
  const row = (results[0]?.results as ItemRow[] | undefined)?.[0];
  if (!row) return null;
  return { rev: revOf(results[1]), item: itemFromRow(row) };
}
