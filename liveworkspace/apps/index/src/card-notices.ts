// A Plan card's status move in its assignees' Inbox (liveworkspace/docs/specs/004-index/inbox-reading.md "The whole
// card", blueprint inbox.md "Card notices"). liveplanner pushes each move (`PUT /app/items/:id/card-moves`, at most
// CARD_MOVES_MAX); each becomes a notice for every account the card is assigned to, the mover aside. A card's
// assignees are its open actions under COLLAB_CARDS_TAB, element the card's id (the Assignee's action under the card's
// id, another person field's under `<card id>~<field id>`), as its latest cards push left them.
//
// Each notice is a row of `automation_notices` with `rule` '' and id `cn:<sha-256 of item, card, time, person>`, so a
// move sent again writes nothing new; `text` holds the move as JSON with the card as its action held it. `GET /inbox`
// answers a person's newest 50 of the last 30 days, on items they still reach, as `cardNotices`.

import { sha256Hex } from '@liveworkspace/api-schema/sha256';
import {
  CARD_MOVES_MAX,
  COLLAB_CARDS_TAB,
  type App,
  type CardColumn,
  type CollabCard,
  type InboxCardNotice,
} from '@liveworkspace/index-client';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { AUTOMATION_NOTICES_READ_MAX, AUTOMATION_NOTICE_DAYS } from './automation-step-notices';
import { isId, isPartId } from './codec';
import type { Env } from './env';
import { noContent, readObject } from './http';

// How long a move's words and the card's may be (longer is cut), as the app's outbox cuts them.
const CARD_TEXT_MAX = 200;
// The most people one card's move tells.
const CARD_NOTICE_PEOPLE_MAX = 10;
// The longest notice text kept: a card cut as below stays well inside it.
export const CARD_NOTICE_TEXT_MAX = 4_000;
// Rows one insert takes, so no statement's JSON grows past D1's limits.
const INSERT_CHUNK = 25;

type Move = {
  cardId: string;
  from: string;
  to: string;
  // The states' names as the plan's boards give them, null where the app named none.
  fromName: string | null;
  toName: string | null;
  actorId: string | null;
  actorName: string | null;
  at: number;
};

const cut = (v: unknown): string | null =>
  typeof v === 'string' ? cutText(v, CARD_TEXT_MAX) : null;

/** A pushed move, or null for a malformed one. */
export function cardMoveOf(value: unknown): Move | null {
  if (!value || typeof value !== 'object') return null;
  const m = value as Record<string, unknown>;
  const at = m['at'];
  if (!isPartId(m['cardId']) || typeof m['from'] !== 'string' || typeof m['to'] !== 'string')
    return null;
  if (typeof at !== 'number' || !Number.isSafeInteger(at) || at < 0) return null;
  return {
    cardId: m['cardId'],
    from: cutText(m['from'], CARD_TEXT_MAX),
    to: cutText(m['to'], CARD_TEXT_MAX),
    fromName: cut(m['fromName']) || null,
    toName: cut(m['toName']) || null,
    actorId: cut(m['actorId']) || null,
    actorName: cut(m['actorName']) || null,
    at,
  };
}

const isAccount = (v: unknown): v is string =>
  typeof v === 'string' && isId(v) && v.startsWith('user_') && !v.includes(':');

/** The card as a notice keeps it: its number, type, title, board and column, each word cut; null for a card that
 *  does not read as one. */
export function cardSnapshotOf(value: unknown): CollabCard | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as Record<string, unknown>;
  const type = cut(c['type']);
  const typeLabel = cut(c['typeLabel']);
  const title = cut(c['title']);
  if (type === null || typeLabel === null || title === null) return null;
  const key = typeof c['key'] === 'number' && Number.isSafeInteger(c['key']) ? c['key'] : null;
  const ref = cut(c['ref']);
  const b = c['board'] as Record<string, unknown> | null | undefined;
  const board =
    b && typeof b === 'object'
      ? {
          tabId: cut(b['tabId']) ?? '',
          elementId: cut(b['elementId']) ?? '',
          title: cut(b['title']) ?? '',
          tabName: cut(b['tabName']) ?? '',
        }
      : null;
  const col = c['column'] as Record<string, unknown> | null | undefined;
  const color = cut(col?.['color']);
  const column: CardColumn | null =
    col && typeof col === 'object' && typeof col['name'] === 'string'
      ? {
          name: cutText(col['name'], CARD_TEXT_MAX),
          ...(color ? { color } : {}),
          done: col['done'] === true,
        }
      : null;
  return { key, ...(ref ? { ref } : {}), type, typeLabel, title, board, column };
}

/** `PUT /app/items/:id/card-moves` from the item's own app: 204 whatever it says, a malformed move (or a push past
 *  CARD_MOVES_MAX) skipped. An archived item keeps no Inbox and tells no one. */
export async function pushCardMoves(
  request: Request,
  env: Env,
  app: App,
  itemId: string,
  scope: string,
): Promise<Response> {
  const body = await readObject(request);
  const pushed = body?.['moves'];
  if (!Array.isArray(pushed) || scope.startsWith('a:')) return noContent();
  const moves = (pushed as unknown[])
    .slice(0, CARD_MOVES_MAX)
    .map(cardMoveOf)
    .filter((m): m is Move => m !== null);
  if (moves.length === 0) return noContent();
  const db = env.INDEX_DB;
  const held = await db
    .prepare(
      `SELECT element_id, assignee_id, card FROM collab_actions
       WHERE app = ? AND item_id = ? AND tab_id = ? AND status = 'open' AND assignee_id IS NOT NULL
         AND element_id IN (SELECT value FROM json_each(?))
       ORDER BY element_id, action_id`,
    )
    .bind(app, itemId, COLLAB_CARDS_TAB, JSON.stringify([...new Set(moves.map((m) => m.cardId))]))
    .all<{ element_id: string; assignee_id: string; card: string | null }>();
  // Each card's assignees (accounts only, unique) and the card as its first action holds it.
  const cards = new Map<string, { people: string[]; card: CollabCard | null }>();
  for (const r of held.results ?? []) {
    const entry = cards.get(r.element_id) ?? { people: [], card: null };
    cards.set(r.element_id, entry);
    if (
      isAccount(r.assignee_id) &&
      !entry.people.includes(r.assignee_id) &&
      entry.people.length < CARD_NOTICE_PEOPLE_MAX
    )
      entry.people.push(r.assignee_id);
    if (!entry.card && r.card) {
      try {
        entry.card = cardSnapshotOf(JSON.parse(r.card));
      } catch {
        // A card that does not parse: the next action's, or none.
      }
    }
  }
  const now = Date.now();
  const rows: { id: string; person: string; text: string; at: number }[] = [];
  for (const move of moves) {
    const entry = cards.get(move.cardId);
    if (!entry?.card) continue;
    const text = JSON.stringify({
      cardId: move.cardId,
      from: move.from,
      to: move.to,
      ...(move.fromName ? { fromName: move.fromName } : {}),
      ...(move.toName ? { toName: move.toName } : {}),
      by: { id: move.actorId, name: move.actorName },
      card: entry.card,
    });
    if (text.length > CARD_NOTICE_TEXT_MAX) continue;
    for (const person of entry.people) {
      if (person === move.actorId) continue;
      const id = `cn:${await sha256Hex(
        new TextEncoder().encode(`${itemId}\n${move.cardId}\n${move.at}\n${person}`),
      )}`;
      // A move from a clock running fast is taken as now, so it never sits above every later one.
      rows.push({ id, person, text, at: Math.min(move.at, now) });
    }
  }
  const statements: D1PreparedStatement[] = [];
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO automation_notices (id, person_id, app, item_id, rule, text, at)
           SELECT json_extract(value, '$.id'), json_extract(value, '$.person'), ?1, ?2, '',
             json_extract(value, '$.text'), json_extract(value, '$.at')
           FROM json_each(?3)`,
        )
        .bind(app, itemId, JSON.stringify(rows.slice(i, i + INSERT_CHUNK))),
    );
  }
  if (statements.length > 0) await db.batch(statements);
  return noContent();
}

/** A person's newest card notices of the last 30 days, on items still there, out of the Trash and that they still
 *  reach (`reachable` over `i`, bound with `reachArgs`, as the rules' notices read). */
export function cardNoticesQuery(
  personId: string,
  now: number,
  reachable: string,
  reachArgs: readonly unknown[],
): { sql: string; args: unknown[] } {
  return {
    sql: `SELECT n.id, n.app, n.item_id, i.title AS item_title, i.team_id AS item_team_id, n.text, n.at
      FROM automation_notices n JOIN items i ON i.id = n.item_id
      WHERE n.person_id = ? AND n.at >= ? AND n.id LIKE 'cn:%' AND i.trashed_at IS NULL
        AND i.archived_at IS NULL AND ${reachable}
      ORDER BY n.at DESC LIMIT ${AUTOMATION_NOTICES_READ_MAX}`,
    args: [personId, now - AUTOMATION_NOTICE_DAYS * 86_400_000, ...reachArgs],
  };
}

const textOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** A card notice's row as the Inbox answers it, or null for one whose text does not read (left out, never failing
 *  the read). */
export function cardNoticeOf(r: Record<string, unknown>): InboxCardNotice | null {
  const row = r as Partial<Record<'id' | 'app' | 'item_id' | 'item_title' | 'text', string>> & {
    item_team_id?: string | null;
    at?: number;
  };
  let facts: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(row.text ?? '');
    if (!parsed || typeof parsed !== 'object') return null;
    facts = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  const card = cardSnapshotOf(facts['card']);
  const cardId = facts['cardId'];
  if (
    !card ||
    !isPartId(cardId) ||
    typeof facts['from'] !== 'string' ||
    typeof facts['to'] !== 'string'
  )
    return null;
  const by = (facts['by'] ?? {}) as Record<string, unknown>;
  return {
    id: row.id ?? '',
    app: row.app as App,
    itemId: row.item_id ?? '',
    itemTitle: row.item_title ?? '',
    itemTeamId: row.item_team_id ?? null,
    kind: 'status',
    card: { ...card, id: cardId },
    from: facts['from'],
    to: facts['to'],
    fromName: textOrNull(facts['fromName']),
    toName: textOrNull(facts['toName']),
    by: { id: textOrNull(by['id']), name: textOrNull(by['name']) },
    at: Number(row.at),
  };
}
