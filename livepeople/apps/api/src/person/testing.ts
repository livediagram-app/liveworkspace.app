// Tests only: a person's file on real SQLite, with someone in it.
import { DatabaseSync } from 'node:sqlite';
import { ItemDb } from '@liveworkspace/index-app';
import { nodeDurableState, nodeItemSql, nodeTransaction } from '@liveworkspace/index-app/testing';
import { newDetails, readRecord, type Catchup, type Level } from '@livepeople/people';
import type { Caller } from './caller';
import { ensureSchema } from './schema';
import { PersonStore, type HeldRecord } from './store';

export const OWNER = 'user_owner';
export const PAT = 'user_pat';

export function testStore(): PersonStore {
  const db = new DatabaseSync(':memory:');
  const sql = nodeItemSql(db);
  return new PersonStore(
    new ItemDb(sql, {
      transaction: nodeTransaction(db),
      ensureSchema: () => ensureSchema(sql),
      onWrite: () => {},
    }),
  );
}
export function testPerson(): PersonStore {
  const store = testStore();
  store.start(
    { id: 'p1', name: 'Priya Shah', ownerId: OWNER, teamId: 'team_1', details: newDetails() },
    1000,
  );
  return store;
}
export const caller = (level: Level | null, id = OWNER, agent: string | null = null): Caller => ({
  id,
  name: id === OWNER ? 'Olive Owner' : 'Pat Participant',
  agent,
  level,
});

export const CATCHUP = {
  kind: 'catchup',
  date: '2026-12-03',
  sentiment: 'tough',
  headline: 'A long month',
  parts: [
    { id: 'n1', heading: 'Private', text: 'Thinking of leaving', shared: false },
    { id: 'n2', heading: 'Next steps', text: 'Pair on the launch', shared: true },
  ],
  themes: ['Workload'],
  actions: [
    { id: 'a1', text: 'Move the launch', due: '2026-12-10', assignee: PAT },
    { id: 'a2', text: 'Book leave', assignee: null },
  ],
} as const;

export function heldCatchup(over: Partial<Catchup> = {}): HeldRecord & { record: Catchup } {
  const read = readRecord({ ...CATCHUP, ...over });
  if (!read.ok) throw new Error(read.why);
  return {
    id: 'r1',
    addedAt: 5,
    addedById: OWNER,
    addedBy: { name: 'Olive Owner', agent: null },
    version: 1,
    record: read.record as Catchup,
  };
}

/** A person's object storage. Clearing it takes the SQL too, as Cloudflare's does. */
export function roomState(id: string) {
  const { state, db } = nodeDurableState(id);
  const all =
    "SELECT type, name FROM sqlite_master WHERE type IN ('trigger', 'table') AND name NOT LIKE 'sqlite_%'";
  Reflect.set(state.storage, 'deleteAll', async () => {
    for (const { type, name } of db.prepare(`${all} ORDER BY type DESC`).all())
      db.exec(`DROP ${String(type)} ${String(name)}`);
  });
  return { state, db };
}
