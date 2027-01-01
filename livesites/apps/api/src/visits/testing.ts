// The visit store over node's SQLite, for tests.
import { DatabaseSync } from 'node:sqlite';
import { VISIT_SCHEMA } from './visit-schema';
import { visitStore } from './visit-store';

export function testVisits(now: () => number, db = new DatabaseSync(':memory:')) {
  db.exec(VISIT_SCHEMA);
  const rows = <T>(query: string, ...bindings: unknown[]) =>
    db.prepare(query).all(...(bindings as never[])) as T[];
  let writes = 0;
  const store = visitStore(
    {
      rows: <T>(query: string, ...bindings: unknown[]) => {
        if (/^\s*(INSERT|UPDATE)/.test(query)) writes += 1;
        return rows<T>(query, ...bindings);
      },
      once: (fn) => fn(),
    },
    now,
  );
  return { db, store, rows, writes: () => writes };
}
