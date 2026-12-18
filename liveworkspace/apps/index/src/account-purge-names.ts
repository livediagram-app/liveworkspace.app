// A closed account's name where no id stands beside it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Closing an account", Work Tracker 1947): a meeting's list of who was in it (`item_calls.names`, as the Space's room
// reported them), the inviter's name on a call invite (`item_call_invites.by_name`), and an `@` mention in a thread's
// latest comment text. account-purge.ts runs this first in every pass, before any row that keeps their name beside
// their id is rewritten, so a pass that runs out of time finds the names again.
//
// The names are the request's (accounts reads the account's own and its profile's as it closes) and those the index's
// own rows keep beside their id: a thread's latest author, an action given to or by them, an event they did.

import { ANONYMISED_NAME } from '@liveworkspace/index-app';
import { mentionHandle } from '@liveworkspace/model-core/comment-mentions';

// The most names one purge looks for, and the longest (a profile's name is up to 120 characters).
export const PURGE_NAMES_MAX = 8;
export const PURGE_NAME_MAX = 120;
// What a mention of them reads instead: the name the apps use, and its handle.
const MENTION_NAME = `@${ANONYMISED_NAME}`;
const MENTION_HANDLE = `@${mentionHandle(ANONYMISED_NAME)}`;

type Db = D1Database;
export type NameBudget = { deadline: number; calls: number };

const spent = (budget: NameBudget) => budget.calls <= 0 || Date.now() >= budget.deadline;

/** A request's `names`: up to PURGE_NAMES_MAX strings, each trimmed to 1 to PURGE_NAME_MAX characters; null when it
 *  is anything else. Absent is none. */
export function readPurgeNames(raw: unknown): string[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > PURGE_NAMES_MAX) return null;
  const names: string[] = [];
  for (const value of raw) {
    if (typeof value !== 'string') return null;
    const name = value.trim();
    if (!name || name.length > PURGE_NAME_MAX) return null;
    names.push(name);
  }
  return [...new Set(names)];
}

// A name worth looking for: not the placeholders a closed or unnamed person already reads as.
const isRealName = (name: unknown): name is string =>
  typeof name === 'string' &&
  name.trim() !== '' &&
  name.trim() !== ANONYMISED_NAME &&
  name.trim() !== 'Someone';

/** Their names: the request's first, then those the index's own rows keep beside their id. One batch of reads. */
export async function namesOf(db: Db, person: string, given: readonly string[]): Promise<string[]> {
  const read = (sql: string) => db.prepare(sql).bind(person, PURGE_NAMES_MAX);
  const found = await db.batch<{ name: string | null }>([
    // The threads they are in whose latest comment is theirs (through collab_thread_people's key).
    db
      .prepare(
        `SELECT DISTINCT t.latest_author_name AS name FROM collab_thread_people p
         JOIN collab_threads t USING (app, item_id, tab_id, element_id)
         WHERE p.person_id = ?1 AND t.latest_author_id = ?1 LIMIT ?2`,
      )
      .bind(person, PURGE_NAMES_MAX),
    read(
      'SELECT DISTINCT assignee_name AS name FROM collab_actions WHERE assignee_id = ?1 AND assignee_name IS NOT NULL LIMIT ?2',
    ),
    read(
      'SELECT DISTINCT assigner_name AS name FROM collab_actions WHERE assigner_id = ?1 AND assigner_name IS NOT NULL LIMIT ?2',
    ),
    read(
      'SELECT DISTINCT actor_name AS name FROM events WHERE actor_id = ?1 AND actor_name IS NOT NULL LIMIT ?2',
    ),
  ]);
  const names = [...given, ...found.flatMap((r) => r.results.map((row) => row.name))]
    .filter(isRealName)
    .map((name) => name.trim().slice(0, PURGE_NAME_MAX));
  return [...new Set(names)].slice(0, PURGE_NAMES_MAX);
}

// The calls they could have been in: hosted, invited to, or whose item or Space they opened or had shared with them.
// A union of rowids, each on an index (item_calls_host, item_call_invites_person, and the opens and shared_with keys
// with item_calls_item and item_calls_space), at most five terms a level as D1 allows. Binds the person at ?3.
const REACHED = `SELECT item_id FROM opens WHERE person_id = ?3
  UNION SELECT item_id FROM shared_with WHERE person_id = ?3`;
const THEIR_CALLS = `
  SELECT rowid FROM item_calls WHERE host_id = ?3
  UNION SELECT c.rowid FROM item_call_invites i JOIN item_calls c ON c.id = i.call_id WHERE i.person_id = ?3
  UNION SELECT rowid FROM item_calls WHERE item_id IN (${REACHED})
  UNION SELECT rowid FROM item_calls WHERE space_id IN (${REACHED})`;

/** The chunked statements that take their names off their calls: each entry of a meeting's names that is exactly one
 *  of theirs, and the inviter's name on an invite of one of those calls, read ANONYMISED_NAME. A row rewritten no
 *  longer matches, so each runs until it touches fewer than `chunk` rows. */
export function callNameStatements(
  db: Db,
  person: string,
  names: readonly string[],
  chunk: number,
): (() => D1PreparedStatement)[] {
  if (names.length === 0) return [];
  const list = JSON.stringify(names);
  const isTheirs = 'IN (SELECT value FROM json_each(?1))';
  return [
    () =>
      db
        .prepare(
          `UPDATE item_calls SET names = (
             SELECT json_group_array(CASE WHEN value ${isTheirs} THEN ?2 ELSE value END)
             FROM json_each(item_calls.names))
           WHERE rowid IN (
             SELECT rowid FROM item_calls WHERE rowid IN (${THEIR_CALLS})
               AND CASE WHEN json_valid(names) THEN EXISTS (
                 SELECT 1 FROM json_each(item_calls.names) WHERE value ${isTheirs}) END
             LIMIT ?4)`,
        )
        .bind(list, ANONYMISED_NAME, person, chunk),
    () =>
      db
        .prepare(
          `UPDATE item_call_invites SET by_name = ?2 WHERE rowid IN (
             SELECT i.rowid FROM item_call_invites i JOIN item_calls c ON c.id = i.call_id
             WHERE c.rowid IN (${THEIR_CALLS}) AND i.by_name ${isTheirs} LIMIT ?4)`,
        )
        .bind(list, ANONYMISED_NAME, person, chunk),
  ];
}

type Token = { text: string; becomes: string };

// What an `@` mention of them looks like in text: `@<name>` and `@<handle>`, longest first, so a longer one that
// starts the same is tried before a shorter.
export function mentionTokens(names: readonly string[]): Token[] {
  const tokens = new Map<string, string>();
  for (const name of names) {
    tokens.set(`@${name}`, MENTION_NAME);
    const handle = mentionHandle(name);
    if (handle) tokens.set(`@${handle}`, MENTION_HANDLE);
  }
  return [...tokens]
    .map(([text, becomes]) => ({ text, becomes }))
    .sort((a, b) => b.text.length - a.text.length);
}

// A character that carries a name or handle on: a match followed by one is part of a longer name, and is left.
const continuesName = (ch: string | undefined): boolean =>
  ch !== undefined && (ch === '-' || ch === '_' || /[\p{L}\p{N}]/u.test(ch));

/** The text with every whole mention of them replaced. One pass left to right, no regular expression: at each `@` that
 *  starts a word, the first token (longest first) that starts there and ends on a boundary. */
export function scrubMentions(text: string, tokens: readonly Token[]): string {
  if (tokens.length === 0 || !text.includes('@')) return text;
  let out = '';
  let from = 0;
  let at = text.indexOf('@');
  while (at !== -1) {
    // An `@` inside a word (an address, `a@b`) starts no mention.
    const hit =
      !continuesName(text[at - 1]) &&
      tokens.find((t) => text.startsWith(t.text, at) && !continuesName(text[at + t.text.length]));
    if (hit) {
      out += text.slice(from, at) + hit.becomes;
      from = at + hit.text.length;
      at = text.indexOf('@', from);
    } else {
      at = text.indexOf('@', at + 1);
    }
  }
  return out + text.slice(from);
}

type ThreadText = {
  app: string;
  item_id: string;
  tab_id: string;
  element_id: string;
  latest_text: string;
};

/** Their mentions off the latest comment text of every thread they are in, `chunk` threads a read in key order (the
 *  people table's), each changed one rewritten in one batch, and only while its text is still what was read (a push
 *  meanwhile wins). Returns whether it finished. */
export async function scrubThreadMentions(
  db: Db,
  budget: NameBudget,
  person: string,
  names: readonly string[],
  chunk: number,
): Promise<boolean> {
  const tokens = mentionTokens(names);
  if (tokens.length === 0) return true;
  let after: [string, string, string, string] = ['', '', '', ''];
  for (;;) {
    if (spent(budget)) return false;
    budget.calls--;
    const { results } = await db
      .prepare(
        `SELECT p.app, p.item_id, p.tab_id, p.element_id, t.latest_text FROM collab_thread_people p
         JOIN collab_threads t USING (app, item_id, tab_id, element_id)
         WHERE p.person_id = ? AND (p.app, p.item_id, p.tab_id, p.element_id) > (?, ?, ?, ?)
           AND instr(t.latest_text, '@') > 0
         ORDER BY p.app, p.item_id, p.tab_id, p.element_id LIMIT ?`,
      )
      .bind(person, ...after, chunk)
      .all<ThreadText>();
    const changed = results.flatMap((row) => {
      const text = scrubMentions(row.latest_text, tokens);
      return text === row.latest_text ? [] : [{ row, text }];
    });
    if (changed.length > 0) {
      budget.calls--;
      await db.batch(
        changed.map(({ row, text }) =>
          db
            .prepare(
              `UPDATE collab_threads SET latest_text = ?
               WHERE app = ? AND item_id = ? AND tab_id = ? AND element_id = ? AND latest_text = ?`,
            )
            .bind(text, row.app, row.item_id, row.tab_id, row.element_id, row.latest_text),
        ),
      );
    }
    const last = results.at(-1);
    if (!last || results.length < chunk) return true;
    after = [last.app, last.item_id, last.tab_id, last.element_id];
  }
}
