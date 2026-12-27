// A closed account's name off a plan that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which plans name them (POST /api/internal/people/:id/purge), and each plan's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments,
// cards, assignments and reactions in each tab, the cards' own fields, comment threads and history and who made or changed them, the changesets they
// wrote, the sheets they last edited, who connected the plan to GitHub, and the plan's owner when it was their team plan. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), each by raw id and by hashed `itemPersonId`, so what they left as a guest reads Deleted account as theirs does.

import {
  ANONYMISED_NAME,
  ANONYMISED_PERSON,
  anonymiseJsonText,
  anonymiseReactionsText,
  closedPersonIds,
  isAnySql,
  mentionsAnySql,
} from '@liveworkspace/index-app';
import { anonymiseRun } from '@liveworkspace/automations/room';
import { historyValueOf, isItemPerson, itemPersonId } from '@liveplanner/items';
import { ANONYMISED_ITEM_PERSON } from '../db/items';
import { anonymisePeopleText } from './anonymise-people';
import { FORGET_ASSISTANTS_SQL } from './known-assistants';
import { clearSnapshotAuthors } from '@liveworkspace/snapshots/server';
import type { PlanEnv } from '../types';

// A closed account as a card, its history and a sheet name them.
const ANONYMISED_AUTHOR = JSON.stringify(ANONYMISED_ITEM_PERSON);

// A row's history changes with `then` in place of each change `when` holds for (`j.value`, one change), in order.
const changesWith = (when: string, then: string) =>
  `(SELECT json_group_array(json(CASE WHEN ${when} THEN ${then} ELSE j.value END))
      FROM json_each(item_history.changes) j)`;

// A change set to them, as it reads once their account is closed.
const CLOSED_CHANGE = `json_set(j.value, '$.value', ?1, '$.who', ?2)`;

// The SQL that reads a JSON person column's hashed id, or nothing when the column is not JSON (a pre-person row
// holds the raw id), so one odd row can't fail the whole batch.
const personIdOf = (col: string) => `CASE WHEN json_valid(${col}) THEN ${col} ->> '$.id' END`;

export async function anonymisePlan(
  env: PlanEnv,
  planId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  const db = env.PLAN_DB;
  const now = Date.now();
  // Every id they had, raw and hashed, each list bound as one JSON parameter (`instr` over it, never a bound LIKE:
  // Durable Object SQLite refuses a LIKE pattern over 50 bytes).
  const ids = closedPersonIds(personId, guestIds);
  const hashes = await Promise.all(ids.map((id) => itemPersonId(id)));
  const idList = JSON.stringify(ids);
  const hashList = JSON.stringify(hashes);
  const needles = JSON.stringify([...ids, ...hashes]);
  const [tabs, items, threads, runs] = await db.batch([
    db
      .prepare(
        `SELECT t.id, t.data, t.rev FROM tabs t JOIN plan_tabs pt ON pt.tab_id = t.id
          WHERE pt.plan_id = ?1 AND ${mentionsAnySql('t.data', '?2')}`,
      )
      .bind(planId, needles),
    db
      .prepare(
        `SELECT id, fields FROM items WHERE plan_id = ?1 AND ${mentionsAnySql('fields', '?2')}`,
      )
      .bind(planId, needles),
    // The cards' comment threads this plan stores: their comments, who started them, who resolved them and the
    // reactions on their comments (the last two by hashed id).
    db
      .prepare(
        `SELECT id, comments, created_by, resolved_by_id FROM card_threads
          WHERE plan_id = ?1
            AND (${mentionsAnySql('comments', '?2')} OR ${mentionsAnySql('created_by', '?2')}
                 OR ${mentionsAnySql('comments', '?3')} OR ${isAnySql('resolved_by_id', '?3')})`,
      )
      .bind(planId, idList, hashList),
    // The Audit Trail's runs a change of theirs started.
    db
      .prepare(`SELECT id, body FROM automation_runs WHERE ${mentionsAnySql('body', '?1')}`)
      .bind(hashList),
  ]);
  const writes: D1PreparedStatement[] = [];
  for (const tab of (tabs?.results ?? []) as { id: string; data: string; rev: number }[]) {
    // Their raw id where the tab names them, then the reactions they left on its comments and the people a Session
    // tab holds, by hashed id.
    const named = anonymiseJsonText(tab.data, ids);
    const reacted = anonymiseReactionsText(named.value, hashes);
    const people = anonymisePeopleText(reacted.value, hashes);
    const { value } = people;
    if (named.changed || reacted.changed || people.changed) {
      writes.push(
        db
          .prepare('UPDATE tabs SET data = ?, rev = ?, updated_at = ? WHERE id = ? AND rev = ?')
          .bind(value, tab.rev + 1, now, tab.id, tab.rev),
      );
    }
  }
  for (const item of (items?.results ?? []) as { id: string; fields: string }[]) {
    writes.push(...namedHistoryWrites(db, planId, item, hashes));
    // A card's people are held by hashed id (Assignee, Person fields, Time Spent), an old card's by raw id.
    const named = anonymiseJsonText(item.fields, ids);
    const { value, changed } = anonymisePeopleText(named.value, hashes);
    if (named.changed || changed) {
      writes.push(
        db
          .prepare('UPDATE items SET fields = ? WHERE plan_id = ? AND id = ?')
          .bind(value, planId, item.id),
      );
    }
  }
  type ThreadRow = {
    id: string;
    comments: string;
    created_by: string;
    resolved_by_id: string | null;
  };
  for (const thread of (threads?.results ?? []) as ThreadRow[]) {
    const raw = anonymiseJsonText(thread.comments, ids);
    const comments = anonymiseReactionsText(raw.value, hashes);
    const by = anonymiseJsonText(thread.created_by, ids);
    const resolver = thread.resolved_by_id !== null && hashes.includes(thread.resolved_by_id);
    if (raw.changed || comments.changed || by.changed) {
      writes.push(
        db
          .prepare(
            'UPDATE card_threads SET comments = ?, created_by = ? WHERE plan_id = ? AND id = ?',
          )
          .bind(comments.value, by.value, planId, thread.id),
      );
    }
    if (resolver) {
      writes.push(
        db
          .prepare(
            'UPDATE card_threads SET resolved_by = ?, resolved_by_id = ? WHERE plan_id = ? AND id = ?',
          )
          .bind(ANONYMISED_NAME, ANONYMISED_PERSON, planId, thread.id),
      );
    }
  }
  for (const run of (runs?.results ?? []) as { id: string; body: string }[]) {
    const { value, changed } = anonymiseRun(run.body, hashes, ANONYMISED_ITEM_PERSON);
    if (changed)
      writes.push(
        db.prepare('UPDATE automation_runs SET body = ? WHERE id = ?').bind(value, run.id),
      );
  }
  // The cards' history, the cards' makers and last editors and a sheet's last editor name people by their hashed id
  // (docs/specs/026-plan/items.md "Created and Last Edited", "History"): those read Deleted account. A card from
  // before cards held a person names the raw id, matched too. The LIKE narrows to rows that mention them before
  // any JSON is read.
  const names = (col: string) => `(${isAnySql(personIdOf(col), '?3')} OR ${isAnySql(col, '?4')})`;
  writes.push(
    db
      .prepare(
        `UPDATE item_history SET by = ?1 WHERE plan_id = ?2 AND ${isAnySql("by ->> '$.id'", '?3')}`,
      )
      .bind(ANONYMISED_AUTHOR, planId, hashList),
    // The fields an entry says were set to them (Assignee, a Person field), by the hashed id kept beside the name.
    db
      .prepare(
        `UPDATE item_history SET changes = ${changesWith(isAnySql("j.value ->> '$.who'", '?4'), CLOSED_CHANGE)}
          WHERE plan_id = ?3 AND ${mentionsAnySql('changes', '?4')}`,
      )
      .bind(ANONYMISED_NAME, ANONYMISED_PERSON, planId, hashList),
    db
      .prepare(
        `UPDATE items
            SET created_by = CASE WHEN ${names('created_by')} THEN ?1 ELSE created_by END,
                updated_by = CASE WHEN ${names('updated_by')} THEN ?1 ELSE updated_by END
          WHERE plan_id = ?2
            AND (${mentionsAnySql('created_by', '?3')} OR ${mentionsAnySql('updated_by', '?3')}
                 OR ${isAnySql('created_by', '?4')} OR ${isAnySql('updated_by', '?4')})
            AND (${names('created_by')} OR ${names('updated_by')})`,
      )
      .bind(ANONYMISED_AUTHOR, planId, hashList, idList),
    db
      .prepare(
        `UPDATE sheets SET updated_by = ?1
          WHERE plan_id = ?2 AND ${mentionsAnySql('updated_by', '?3')}
            AND ${isAnySql(personIdOf('updated_by'), '?3')}`,
      )
      .bind(ANONYMISED_AUTHOR, planId, hashList),
    // Who connected the plan to GitHub (docs/specs/026-plan/github-pull-requests.md "Connecting a repository").
    db
      .prepare(
        `UPDATE github_connection SET connected_by = ?1
          WHERE plan_id = ?2 AND ${isAnySql(personIdOf('connected_by'), '?3')}`,
      )
      .bind(ANONYMISED_AUTHOR, planId, hashList),
    // A rule's Made by, Edited by and the version it was saved over (docs/specs/026-plan/automations.md "A rule"), and the triggers of theirs still
    // queued or held by a Wait, which a run's Who Did It and trigger line read. The account a stamp keeps goes with the
    // name: a step in another app has nobody left to act as, and pauses its rule for Take Over Rule.
    ...(['made', 'edited', 'replaced'] as const).map((stamp) =>
      db
        .prepare(
          `UPDATE automation_rules
              SET body = json_remove(json_set(body, '$.${stamp}.by', json(?1)), '$.${stamp}.account')
            WHERE ${isAnySql(`body ->> '$.${stamp}.by.id'`, '?2')}`,
        )
        .bind(ANONYMISED_AUTHOR, hashList),
    ),
    ...(['automation_queue', 'automation_waiting'] as const).map((table) =>
      db
        .prepare(
          `UPDATE ${table} SET event = json_set(event, '$.by', json(?1))
            WHERE ${isAnySql("event ->> '$.by.id'", '?2')}`,
        )
        .bind(ANONYMISED_AUTHOR, hashList),
    ),
    db
      .prepare(
        `UPDATE agent_changesets SET author_id = ?1, author_name = ?2
          WHERE plan_id = ?3 AND ${isAnySql('author_id', '?4')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, planId, idList),
    // Their AI assistants the plan remembered (docs/specs/026-plan/items.md "Who it can be handed to").
    db.prepare(FORGET_ASSISTANTS_SQL).bind(hashList),
    // Their calendar feed on the plan (docs/specs/026-plan/calendar-feed.md "The feed link").
    db
      .prepare(`DELETE FROM calendar_feeds WHERE plan_id = ?1 AND ${isAnySql('person_id', '?2')}`)
      .bind(planId, idList),
    db
      .prepare(`UPDATE plan SET owner_id = ?1 WHERE id = ?2 AND ${isAnySql('owner_id', '?3')}`)
      .bind(ANONYMISED_PERSON, planId, idList),
    // Their once-only email claims (@liveworkspace/index-app notify-claims.ts) name them as the sender, and the plan
    // remembers them among the editors it has seen (plan-cards-push.ts known_people), by raw id: both go.
    db.prepare(`DELETE FROM notify_claims WHERE ${isAnySql('sender')}`).bind(idList),
    db.prepare(`DELETE FROM known_people WHERE ${isAnySql('person_id')}`).bind(idList),
  );
  const results = await db.batch(writes);
  // The snapshots they took here (liveworkspace/docs/specs/014-snapshots "When an account closes", Work Tracker 1310):
  // the author only; the snapshot is the item's and stays.
  const snapshots = await clearSnapshotAuthors(db, ids, {
    id: ANONYMISED_PERSON,
    name: ANONYMISED_NAME,
  });
  return results.reduce((sum, r) => sum + (r.meta.changes ?? 0), 0) + snapshots;
}

// An entry from before a change kept `who` names a person by name alone, which a namesake shares. It is certainly
// them only where a card's field still holds them and the entry is the last one to say that field was set, to their
// name: that write is what put them there. Any other such entry stays, and goes with its age (180 days).
function namedHistoryWrites(
  db: D1Database,
  planId: string,
  item: { id: string; fields: string },
  hashes: readonly string[],
): D1PreparedStatement[] {
  let fields: unknown;
  try {
    fields = JSON.parse(item.fields);
  } catch {
    return [];
  }
  if (typeof fields !== 'object' || fields === null) return [];
  return Object.entries(fields).flatMap(([field, held]) => {
    if (!isItemPerson(held) || !hashes.includes(held.id)) return [];
    return [
      db
        .prepare(
          `UPDATE item_history SET changes = ${changesWith(
            `j.value ->> '$.kind' = 'set' AND j.value ->> '$.field' = ?5 AND j.value ->> '$.value' = ?6
              AND j.value ->> '$.who' IS NULL`,
            CLOSED_CHANGE,
          )}
            WHERE id = (SELECT h.id FROM item_history h, json_each(h.changes) c
                         WHERE h.plan_id = ?3 AND h.item_id = ?4 AND c.value ->> '$.field' = ?5
                         ORDER BY h.id DESC LIMIT 1)`,
        )
        .bind(
          ANONYMISED_NAME,
          ANONYMISED_PERSON,
          planId,
          item.id,
          field,
          historyValueOf(field, held) ?? null,
        ),
    ];
  });
}
