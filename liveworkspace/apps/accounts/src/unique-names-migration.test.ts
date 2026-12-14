import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// 0030_unique_organisation_names.sql (liveworkspace/docs/specs/003-accounts/organisations.md "Organisation names are
// unique", "Existing duplicates"): every organisation is kept and none merged; the first of each name keeps it, each
// later one is renamed "<name> (n)" and its admins told; a name SQL can't key is left for the Worker; then no two live
// organisations can share a key. On a database made by every migration before it.

const MIGRATION = '0030_unique_organisation_names.sql';
const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url).href);
const FILES = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith('.sql'))
  .sort();

function before(): DatabaseSync {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  for (const file of FILES.filter((f) => f < MIGRATION)) {
    sql.exec(readFileSync(MIGRATIONS + file, 'utf8'));
  }
  sql.exec(`
    INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('user_a', 'Ada', 'ada@example.com', 1, 0, 0),
      ('user_b', 'Bea', 'bea@example.com', 1, 0, 0),
      ('user_c', 'Cy', 'cy@example.com', 1, 0, 0);
    INSERT INTO organisation (id, name, createdAt, updatedAt, deletedAt) VALUES
      ('org_first', 'Just Eat Takeaway', 10, 10, NULL),
      ('org_second', 'just  eat takeaway', 20, 20, NULL),
      ('org_third', 'JUST EAT TAKEAWAY', 30, 30, NULL),
      ('org_held', 'Acme', 5, 5, NULL),
      ('org_held2', 'Acme (2)', 6, 6, NULL),
      ('org_acme', 'ACME', 7, 7, NULL),
      ('org_accent', 'Café', 40, 40, NULL),
      ('org_plain', 'Cafe', 50, 50, NULL),
      ('org_gone', 'Just Eat Takeaway', 1, 1, 2),
      ('org_alone', 'Northwind', 60, 60, NULL);
    INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES
      ('org_first', 'user_a', 10),
      ('org_second', 'user_b', 20),
      ('org_second', 'user_c', 20),
      ('org_third', 'user_c', 30);
    INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev) VALUES
      ('t2', 'Kitchen', NULL, 'org_second', 20, 20, 1);
  `);
  return sql;
}

const rows = (sql: DatabaseSync) =>
  sql.prepare('SELECT id, name, nameKey FROM organisation ORDER BY id').all() as {
    id: string;
    name: string;
    nameKey: string | null;
  }[];

describe(MIGRATION, () => {
  it('keeps every organisation, renames the later duplicates and keys what it can', () => {
    const sql = before();
    const teams = sql.prepare('SELECT id, organisationId FROM team').all();
    sql.exec(readFileSync(MIGRATIONS + MIGRATION, 'utf8'));
    const byId = Object.fromEntries(rows(sql).map((r) => [r.id, r]));
    expect(Object.keys(byId)).toHaveLength(10);
    expect(byId.org_first).toMatchObject({
      name: 'Just Eat Takeaway',
      nameKey: 'just eat takeaway',
    });
    expect(byId.org_second).toMatchObject({
      name: 'just  eat takeaway (2)',
      nameKey: 'just eat takeaway (2)',
    });
    expect(byId.org_third).toMatchObject({
      name: 'JUST EAT TAKEAWAY (3)',
      nameKey: 'just eat takeaway (3)',
    });
    // "ACME (2)" is taken by another organisation's name: left for the Worker's pass, unkeyed and unrenamed.
    expect(byId.org_held2).toMatchObject({ nameKey: 'acme (2)' });
    expect(byId.org_acme).toMatchObject({ name: 'ACME', nameKey: null });
    // Accents are the Worker's to fold.
    expect(byId.org_accent).toMatchObject({ name: 'Café', nameKey: null });
    expect(byId.org_plain).toMatchObject({ name: 'Cafe', nameKey: 'cafe' });
    // A deleted one is left as it was.
    expect(byId.org_gone).toMatchObject({ name: 'Just Eat Takeaway', nameKey: null });
    expect(byId.org_alone).toMatchObject({ name: 'Northwind', nameKey: 'northwind' });
    // Nothing merged: the teams are where they were.
    expect(sql.prepare('SELECT id, organisationId FROM team').all()).toEqual(teams);
    // The working tables are gone.
    expect(
      sql
        .prepare(
          "SELECT name FROM sqlite_master WHERE name IN ('organisation_name_rank', 'organisation_name_fix')",
        )
        .all(),
    ).toEqual([]);
  });

  it("tells the renamed ones' admins, and writes each rename to its audit log", () => {
    const sql = before();
    sql.exec(readFileSync(MIGRATIONS + MIGRATION, 'utf8'));
    expect(
      sql
        .prepare(
          `SELECT userId, kind, organisationId, organisationName, previousName FROM organisation_notice
           ORDER BY organisationId, userId`,
        )
        .all(),
    ).toEqual([
      {
        userId: 'user_b',
        kind: 'renamed_duplicate',
        organisationId: 'org_second',
        organisationName: 'just  eat takeaway (2)',
        previousName: 'just  eat takeaway',
      },
      {
        userId: 'user_c',
        kind: 'renamed_duplicate',
        organisationId: 'org_second',
        organisationName: 'just  eat takeaway (2)',
        previousName: 'just  eat takeaway',
      },
      {
        userId: 'user_c',
        kind: 'renamed_duplicate',
        organisationId: 'org_third',
        organisationName: 'JUST EAT TAKEAWAY (3)',
        previousName: 'JUST EAT TAKEAWAY',
      },
    ]);
    const events = (
      sql.prepare('SELECT body FROM index_events_outbox ORDER BY id').all() as { body: string }[]
    ).map((r) => JSON.parse(r.body));
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      type: 'organisation_changed',
      title: 'just  eat takeaway (2)',
      detail: { teamId: 'org_second', change: 'renamed', reason: 'duplicate_name' },
    });
  });

  it('then refuses a second live organisation of one key, and frees a deleted one’s', () => {
    const sql = before();
    sql.exec(readFileSync(MIGRATIONS + MIGRATION, 'utf8'));
    expect(() =>
      sql.exec(
        `INSERT INTO organisation (id, name, nameKey, createdAt, updatedAt) VALUES ('x', 'X', 'northwind', 1, 1)`,
      ),
    ).toThrow(/UNIQUE/);
    sql.exec(`UPDATE organisation SET deletedAt = 99 WHERE id = 'org_alone'`);
    sql.exec(
      `INSERT INTO organisation (id, name, nameKey, createdAt, updatedAt) VALUES ('x', 'X', 'northwind', 1, 1)`,
    );
  });
});
