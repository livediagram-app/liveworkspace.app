import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// 0029_organisations.sql (liveworkspace/docs/specs/003-accounts/organisations.md "Existing teams"): every team made
// before organisations moves into one of its own, named by its organisation line or its name, its joined admins its
// admins, with nothing else changed, on a database made by every migration before it.

const MIGRATION = '0029_organisations.sql';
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
    INSERT INTO team (id, name, organisation, createdAt, updatedAt, deletedAt, rev) VALUES
      ('t1', 'Design', 'Northwind', 10, 10, NULL, 1),
      ('t2', 'Product', '   ', 20, 20, NULL, 2),
      ('t3', 'Old', NULL, 30, 30, 40, 3);
    INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev) VALUES
      ('m1', 't1', 'user_a', 'ada@example.com', 'admin', 'joined', 10, 10, 4),
      ('m2', 't1', 'user_b', 'bea@example.com', 'member', 'joined', 11, 11, 5),
      ('m3', 't1', 'user_c', 'cy@example.com', 'admin', 'removed', 12, 12, 6),
      ('m4', 't2', 'user_b', 'bea@example.com', 'admin', 'joined', 20, 20, 7),
      ('m5', 't2', NULL, 'new@example.com', 'admin', 'invited', 21, 21, 8),
      ('m6', 't3', 'user_c', 'cy@example.com', 'admin', 'removed', 30, 30, 9);
  `);
  return sql;
}

describe('0029_organisations.sql', () => {
  it('moves every team into an organisation of its own, its joined admins its admins, nothing lost', () => {
    const sql = before();
    const teamsBefore = sql
      .prepare('SELECT id, name, organisation, rev FROM team ORDER BY id')
      .all();
    const membersBefore = sql.prepare('SELECT * FROM team_member ORDER BY id').all();
    sql.exec(readFileSync(MIGRATIONS + MIGRATION, 'utf8'));

    expect(
      sql.prepare('SELECT id, name, createdAt, deletedAt FROM organisation ORDER BY id').all(),
    ).toEqual([
      // The line names it; a blank line is none, so the team's name does.
      { id: 'org_t1', name: 'Northwind', createdAt: 10, deletedAt: null },
      { id: 'org_t2', name: 'Product', createdAt: 20, deletedAt: null },
      // A deleted team's organisation is closed with it.
      { id: 'org_t3', name: 'Old', createdAt: 30, deletedAt: 40 },
    ]);
    expect(sql.prepare('SELECT id, organisationId FROM team ORDER BY id').all()).toEqual([
      { id: 't1', organisationId: 'org_t1' },
      { id: 't2', organisationId: 'org_t2' },
      { id: 't3', organisationId: 'org_t3' },
    ]);
    // Joined admins only: a removed admin and an invitation are not admins of anything.
    expect(
      sql
        .prepare('SELECT organisationId, userId FROM organisation_admin ORDER BY organisationId')
        .all(),
    ).toEqual([
      { organisationId: 'org_t1', userId: 'user_a' },
      { organisationId: 'org_t2', userId: 'user_b' },
    ]);
    // Nothing else of a team or its people changed.
    expect(sql.prepare('SELECT id, name, organisation, rev FROM team ORDER BY id').all()).toEqual(
      teamsBefore,
    );
    expect(sql.prepare('SELECT * FROM team_member ORDER BY id').all()).toEqual(membersBefore);
  });
});
