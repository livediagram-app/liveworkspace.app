// The file card's marks on the list read (`GET /items`, liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Items"): for every item in an answer, its newest `edited` event (who wrote and when, for "Sam edited 2 hours ago"
// and Changed Since You Looked) and the live call about it or in it (for "Priya and Sam are here"). Two statements
// over the answer's ids in one batch, run beside the items' own decoration, never one per item: the edits walk
// `events_item` an id (its newest edit, one probe), the calls are home-dash.ts's (two probes an id).

import type { ItemLastEdit, ItemPresence } from '@liveworkspace/index-client';
import type { Env } from './env';
import { buildCallsQuery, editorOf, presenceById, type BuiltQuery } from './home-dash';
import type { CallRow } from './item-call-reads';

/** Each id's newest `edited` event, as `[actorId, actorName, agent, occurredAt]` JSON (null with none). */
export function buildLastEditQuery(ids: readonly string[]): BuiltQuery {
  const sql = `SELECT k.value AS id, (SELECT json_array(e.actor_id, e.actor_name,
        CASE WHEN json_valid(e.detail) THEN json_extract(e.detail, '$.agent') END, e.occurred_at)
      FROM events e INDEXED BY events_item WHERE e.item_id = k.value AND e.type = 'edited'
      ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) AS edit
    FROM json_each(?) k`;
  return { sql, args: [JSON.stringify(ids)] };
}

/** An edit's JSON as the card reads it: its editor (home-dash.ts editorOf) and when; null when it has neither. */
export function lastEditOf(raw: string | null): ItemLastEdit | null {
  if (!raw) return null;
  const editor = editorOf(raw);
  if (!editor) return null;
  try {
    const at = (JSON.parse(raw) as unknown[])[3];
    return typeof at === 'number' && Number.isFinite(at) ? { editor, at } : null;
  } catch {
    return null;
  }
}

export type ItemMarks = {
  lastEdit: Map<string, ItemLastEdit>;
  calls: Record<string, ItemPresence>;
};

/** The marks of `ids`: one batch of two statements, none at all for no ids. */
export async function itemMarksOf(
  env: Env,
  ids: readonly string[],
  now: number,
): Promise<ItemMarks> {
  if (ids.length === 0) return { lastEdit: new Map(), calls: {} };
  const db = env.INDEX_DB;
  const edits = buildLastEditQuery(ids);
  const calls = buildCallsQuery(ids, now);
  const [editRows, callRows] = (await db.batch([
    db.prepare(edits.sql).bind(...edits.args),
    db.prepare(calls.sql).bind(...calls.args),
  ])) as [D1Result<{ id: string; edit: string | null }>, D1Result<CallRow & { dash_key: string }>];
  const lastEdit = new Map<string, ItemLastEdit>();
  for (const row of editRows.results) {
    const edit = lastEditOf(row.edit);
    if (edit) lastEdit.set(row.id, edit);
  }
  return { lastEdit, calls: presenceById(env, callRows.results, now) };
}
