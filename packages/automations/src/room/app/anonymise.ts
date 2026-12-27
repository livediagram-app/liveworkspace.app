// A closed account's name off an item's rules (liveworkspace/docs/specs/018-automations/automations.md "When an account
// closes"): what each item app hands @liveworkspace/index-app's anonymiseRoom, so the rules, the triggers that wait and
// the Audit Trail are rewritten in the room's one batch. liveplanner, whose rules name plan people, has its own
// (plan-anonymise.ts) over the same anonymiseRun.
import { ANONYMISED_NAME, ANONYMISED_PERSON, mentionsAnySql } from '@liveworkspace/index-app';
import type { AnonymiseContext } from '@liveworkspace/index-app/room/storage/anonymise';
import type { ItemEvent, ItemRule } from '../../item';
import type { AutomationPerson } from '../../types';
import { anonymiseRun } from '../anonymise-run';
import { silently, SOMEONE, type ItemHost } from './host';

// A closed account as a rule, a trigger and a run name them. No step in another app acts as them (item/run.ts).
export const CLOSED_PERSON: AutomationPerson = {
  id: ANONYMISED_PERSON,
  name: ANONYMISED_NAME,
  color: SOMEONE.color,
};

const STAMPS = ['made', 'edited', 'replaced'] as const;

type Rewrite = Pick<AnonymiseContext, 'ids' | 'rewrite'>;

// Every table that names them, its key, and how its text reads once they are gone. The last pass takes their id out
// of what is left: a person a condition or an email names, and what a run or a pause says is gone.
const TABLES: readonly {
  table: string;
  key: string;
  text: string;
  read?: (text: string, ids: readonly string[]) => string;
}[] = [
  {
    table: 'automation_rules',
    key: 'id',
    text: 'body',
    read: (text, ids) => {
      const rule = JSON.parse(text) as ItemRule;
      for (const stamp of STAMPS) {
        const held = rule[stamp];
        if (held && ids.includes(held.by.id)) rule[stamp] = { ...held, by: CLOSED_PERSON };
      }
      return JSON.stringify(rule);
    },
  },
  ...(['automation_queue', 'automation_waiting'] as const).map((table) => ({
    table,
    key: 'id',
    text: 'event',
    read: (text: string, ids: readonly string[]) => {
      const event = JSON.parse(text) as ItemEvent;
      if (event.by && ids.includes(event.by.id)) event.by = CLOSED_PERSON;
      // Action Assigned names who it was given to in its data (item/collab.ts).
      if (ids.includes(String(event.data?.['assigneeId'])))
        event.data = { ...event.data, assignee: ANONYMISED_NAME };
      return JSON.stringify(event);
    },
  })),
  {
    table: 'automation_runs',
    key: 'id',
    text: 'body',
    read: (text, ids) => anonymiseRun(text, ids, CLOSED_PERSON).value,
  },
  // Who each action was given to when the comment triggers last looked: rewritten as the tab is, or the closing itself
  // would read as the action given to someone new.
  { table: 'automation_collab_seen', key: 'tab_id', text: 'summary' },
];

/** The writes that take the person off the item's rules, for `anonymiseRoom`'s batch. A row nobody can read is left as
 *  it is, and a row changed since it was read is not written over. */
export async function ruleAnonymiseWrites(
  db: D1Database,
  ctx: Rewrite & Pick<AnonymiseContext, 'idList'>,
): Promise<D1PreparedStatement[]> {
  // Only an app with comment triggers keeps what they last saw (collab-watch.ts).
  const kept = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'automation%'")
    .all<{ name: string }>();
  const has = new Set(kept.results.map((t) => t.name));
  const tables = TABLES.filter((t) => has.has(t.table));
  if (tables.length === 0) return [];
  const found = await db.batch<{ key: string | number; text: string }>(
    tables.map(({ table, key, text }) =>
      db
        .prepare(
          `SELECT ${key} AS key, ${text} AS text FROM ${table} WHERE ${mentionsAnySql(text, '?1')}`,
        )
        .bind(ctx.idList),
    ),
  );
  return tables.flatMap(({ table, key, text, read }, i) =>
    found[i]!.results.flatMap((row) => {
      let value: string;
      try {
        value = read ? read(row.text, ctx.ids) : row.text;
      } catch {
        return [];
      }
      value = ctx.rewrite(value) ?? value;
      return value === row.text
        ? []
        : [
            db
              .prepare(`UPDATE ${table} SET ${text} = ?1 WHERE ${key} = ?2 AND ${text} = ?3`)
              .bind(value, row.key, row.text),
          ];
    }),
  );
}

/** What an app's document-anonymise.ts spreads into `anonymiseRoom`: the rules' writes, with the app's own (`more`),
 *  in a batch no rule hears as an edit of the item. */
export function anonymiseRules(
  host: ItemHost,
  db: D1Database,
  more?: (ctx: AnonymiseContext) => D1PreparedStatement[] | Promise<D1PreparedStatement[]>,
) {
  return {
    quietly: <T>(write: () => Promise<T>) => silently(host, write),
    writes: async (ctx: AnonymiseContext) => [
      ...(await ruleAnonymiseWrites(db, ctx)),
      ...((await more?.(ctx)) ?? []),
    ],
  };
}
