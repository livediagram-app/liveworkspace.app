import { describe, expect, it } from 'vitest';
import { NAMED_STORE_STEP } from './named-store-schema';
import { takeSnapshot } from './store';
import { testDb } from './test/db';

// Schema step 11 (docs/specs/006-document/version-history.md "Where versions are kept").
describe('the named versions schema step', () => {
  const room = () => {
    const { sql } = testDb();
    sql.exec('CREATE TABLE tabs (id TEXT PRIMARY KEY)');
    sql.exec(NAMED_STORE_STEP);
    return sql;
  };

  it('runs twice without error, since every statement is idempotent', () => {
    const sql = room();
    expect(() => sql.exec(NAMED_STORE_STEP)).not.toThrow();
  });

  it("takes a version's snapshot rows with it when the version goes", async () => {
    const { db, sql } = testDb();
    sql.exec('CREATE TABLE tabs (id TEXT PRIMARY KEY)');
    sql.exec(NAMED_STORE_STEP);
    sql.exec(`INSERT INTO tabs (id) VALUES ('t1')`);
    const taken = await takeSnapshot(db, {
      id: 's1',
      itemId: 'p1',
      text: 'x'.repeat(10),
      name: 'Tab',
      kind: 'manual',
      author: null,
    });
    expect(taken.ok).toBe(true);
    sql.exec(
      `INSERT INTO tab_named_versions (snapshot_id, tab_id, rev, tab_name, element_count, saved_at)
       VALUES ('s1', 't1', 3, 'Tab', 2, 1)`,
    );
    sql.exec(`DELETE FROM tab_named_versions WHERE snapshot_id = 's1'`);
    expect(sql.prepare(`SELECT COUNT(*) AS n FROM snapshots`).get()).toEqual({ n: 0 });
    expect(sql.prepare(`SELECT COUNT(*) AS n FROM snapshot_chunks`).get()).toEqual({ n: 0 });
  });

  it('goes with its tab', () => {
    const sql = room();
    sql.exec(`INSERT INTO tabs (id) VALUES ('t1')`);
    sql.exec(
      `INSERT INTO tab_named_versions (snapshot_id, tab_id, rev, tab_name, element_count, saved_at)
       VALUES ('s2', 't1', 1, 'Tab', 0, 1)`,
    );
    sql.exec(`DELETE FROM tabs WHERE id = 't1'`);
    expect(sql.prepare(`SELECT COUNT(*) AS n FROM tab_named_versions`).get()).toEqual({ n: 0 });
  });
});
