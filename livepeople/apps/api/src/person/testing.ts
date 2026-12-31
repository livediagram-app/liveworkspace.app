// Tests only: a person's file on real SQLite, with someone in it.
import { DatabaseSync } from 'node:sqlite';
import { ItemDb } from '@liveworkspace/index-app';
import { nodeDurableState, nodeItemSql, nodeTransaction } from '@liveworkspace/index-app/testing';
import { newDetails, readRecord, type Catchup } from '@livepeople/people';
import type { HeldRecord } from '@livepeople/person-file';
import { CATCHUP, OWNER } from '@livepeople/person-file/testing';
import { ensureSchema } from './schema';
import { PersonStore } from './store';

export { caller, CATCHUP, OWNER, PAT } from '@livepeople/person-file/testing';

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
