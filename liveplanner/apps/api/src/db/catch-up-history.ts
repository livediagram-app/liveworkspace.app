// Catch Up's plan-wide read of card history (docs/specs/026-plan/catch-up.md "What it reads", blueprint catch-up.md
// C2): every kept entry since a time, newest first, at most `limit`. Only `env.PLAN_DB`, the plan's Durable Object
// storage. Rows are appended in time order, so the newest come first by id.

import { readStoredHistory, type StoredHistoryEntry } from '@liveplanner/items';
import type { PlanEnv } from '../types';

export type StoredCatchUpEntry = StoredHistoryEntry & { itemId: string };

export async function readHistorySince(
  env: Pick<PlanEnv, 'PLAN_DB'>,
  projectId: string,
  since: number,
  limit: number,
): Promise<StoredCatchUpEntry[]> {
  const res = await env.PLAN_DB.prepare(
    `SELECT item_id AS itemId, at, by, tag, changes FROM item_history
      WHERE plan_id = ? AND at >= ? ORDER BY id DESC LIMIT ?`,
  )
    .bind(projectId, since, limit)
    .all<{ itemId: string; at: unknown; by: unknown; tag: unknown; changes: unknown }>();
  const out: StoredCatchUpEntry[] = [];
  for (const row of res.results ?? []) {
    const entry = readStoredHistory(row);
    if (entry && entry.changes.length > 0) out.push({ ...entry, itemId: row.itemId });
  }
  return out;
}
