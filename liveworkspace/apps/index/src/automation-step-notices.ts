// Notify, a step in another app's own (liveworkspace/docs/specs/018-automations/automations.md "Steps in other
// apps"; blueprint cross-app.md "The index"): a notice in chosen people's Inbox, in every app. Each person must reach
// the item whose rule sent it (at view, as the access rule reads them), at most 10 a step; one row a person, made from
// the step's key so a retried run writes nothing new. `GET /inbox` answers a person's newest 50 of the last 30 days as
// `notices` (inbox.ts); past those 30 days the daily run deletes them (sweepAutomationNotices).

import { sha256Hex } from '@liveworkspace/api-schema/sha256';
import {
  CROSS_APP_NOTICE_PEOPLE_MAX,
  type App,
  type AutomationStepAnswer,
} from '@liveworkspace/index-client';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { loadItem } from './access';
import { isId } from './codec';
import type { Env } from './env';

export const AUTOMATION_NOTICES_READ_MAX = 50;
export const AUTOMATION_NOTICE_DAYS = 30;
/** The oldest time a notice is still listed from: the Inbox's reads and the daily run go by this one line. */
export const noticesSince = (now: number) => now - AUTOMATION_NOTICE_DAYS * 86_400_000;
const RULE_MAX = 60;
const TEXT_MAX = 2000;

const isAccount = (v: unknown): v is string =>
  typeof v === 'string' && isId(v) && v.startsWith('user_') && !v.includes(':');

/** The people a Notify names, by id: unique, accounts only, at most 10. */
export function noticePeople(to: unknown): string[] {
  if (!Array.isArray(to)) return [];
  const ids = to
    .map((r) => (r && typeof r === 'object' ? (r as Record<string, unknown>)['person'] : undefined))
    .filter(isAccount);
  return [...new Set(ids)].slice(0, CROSS_APP_NOTICE_PEOPLE_MAX);
}

export async function pushAutomationNotices(
  env: Env,
  sourceId: string,
  app: App,
  push: { key: string; rule: { name: string }; step: Record<string, unknown> },
  now: number,
): Promise<AutomationStepAnswer> {
  const text =
    typeof push.step['text'] === 'string' ? cutText(push.step['text'].trim(), TEXT_MAX) : '';
  const people = noticePeople(push.step['to']);
  if (!text || people.length === 0)
    return { ok: false, code: 'invalid', reason: 'Nobody to notify, or nothing to say' };
  // Only people who reach the item hear from its rules.
  const reach = await Promise.all(
    people.map(async (id) => {
      const loaded = await loadItem(
        env,
        sourceId,
        { person: { id, kind: 'account', teams: [] }, share: null },
        'view',
      );
      if (loaded instanceof Response) await loaded.body?.cancel();
      return loaded instanceof Response ? null : id;
    }),
  );
  const reached = reach.filter((id): id is string => id !== null);
  if (reached.length === 0) return { ok: false, code: 'no_access', reason: '' };
  const rule = cutText(push.rule.name.trim(), RULE_MAX) || 'Untitled';
  const rows = await Promise.all(
    reached.map(async (person) => ({
      id: `an:${await sha256Hex(new TextEncoder().encode(`${push.key}\n${person}`))}`,
      person,
    })),
  );
  await env.INDEX_DB.batch(
    rows.map((r) =>
      env.INDEX_DB.prepare(
        `INSERT OR IGNORE INTO automation_notices (id, person_id, app, item_id, rule, text, at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(r.id, r.person, app, sourceId, rule, text, now),
    ),
  );
  const left = people.length - reached.length;
  const said = reached.length === 1 ? 'Notified 1 person' : `Notified ${reached.length} people`;
  return { ok: true, text: left ? `${said} (${left} can't open this item)` : said };
}

type InboxNotice = {
  id: string;
  app: App;
  itemId: string;
  itemTitle: string;
  itemTeamId: string | null;
  rule: string;
  text: string;
  at: number;
};

/** A person's newest notices of the last 30 days, on items still there, out of the Trash and that they still reach
 *  (`reachable` over `i`, the Inbox's own clause, bound with `reachArgs`). A card's status move (`cn:`, card-notices.ts)
 *  is not a rule's notice and is left out. */
export function noticesQuery(
  personId: string,
  now: number,
  reachable: string,
  reachArgs: readonly unknown[],
): { sql: string; args: unknown[] } {
  return {
    sql: `SELECT n.id, n.app, n.item_id, i.title AS item_title, i.team_id AS item_team_id, n.rule, n.text, n.at
      FROM automation_notices n JOIN items i ON i.id = n.item_id
      WHERE n.person_id = ? AND n.at >= ? AND n.id NOT LIKE 'cn:%' AND i.trashed_at IS NULL
        AND i.archived_at IS NULL AND ${reachable}
      ORDER BY n.at DESC LIMIT ${AUTOMATION_NOTICES_READ_MAX}`,
    args: [personId, noticesSince(now), ...reachArgs],
  };
}

export const noticeOf = (r: Record<string, unknown>): InboxNotice => ({
  id: String(r['id']),
  app: r['app'] as App,
  itemId: String(r['item_id']),
  itemTitle: String(r['item_title'] ?? ''),
  // The team whose library holds the item (null for a person's own), so a space's Dashboard lists its own.
  itemTeamId: r['item_team_id'] == null ? null : String(r['item_team_id']),
  rule: String(r['rule']),
  text: String(r['text']),
  at: Number(r['at']),
});

/** The daily run's chunk, and its rounds a run: as the event log's (events.ts). */
export const NOTICE_SWEEP_CHUNK = 500;
export const NOTICE_SWEEP_ROUNDS = 20;

/** The lapsed messages, oldest first. Every id but a card's status move (`cn:`), as noticesQuery reads them, as two
 *  ranges of the id index: the card moves, which are kept and come to outnumber the rest, are never read. */
export const LAPSED_NOTICES_SQL = `SELECT id FROM (
    SELECT id, at FROM automation_notices WHERE id < 'cn:' AND at < ?1
    UNION ALL SELECT id, at FROM automation_notices WHERE id >= 'cn;' AND at < ?1)
  ORDER BY at LIMIT ?2`;

/** Deletes the messages the Inbox no longer lists, oldest first; whether some are left. They are found once a run and
 *  deleted in chunks, so a backlog costs one read of the messages, not one a chunk. */
export async function sweepAutomationNotices(
  env: Env,
  now = Date.now(),
  { chunk = NOTICE_SWEEP_CHUNK, rounds = NOTICE_SWEEP_ROUNDS } = {},
): Promise<{ deleted: number; more: boolean }> {
  const db = env.INDEX_DB;
  const cap = chunk * rounds;
  const { results } = await db
    .prepare(LAPSED_NOTICES_SQL)
    .bind(noticesSince(now), cap + 1)
    .all<{ id: string }>();
  const ids = results.slice(0, cap).map((r) => r.id);
  let deleted = 0;
  for (let from = 0; from < ids.length; from += chunk) {
    const { meta } = await db
      .prepare('DELETE FROM automation_notices WHERE id IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(ids.slice(from, from + chunk)))
      .run();
    deleted += meta.changes ?? 0;
  }
  return { deleted, more: results.length > cap };
}
