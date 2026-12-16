import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { assertD1Compound } from '@liveworkspace/api-kit/d1-compound-guard';
import { describe, expect, it } from 'vitest';
import { foreignKeyProblems } from '../scripts/items-rebuild-check';

// 0041_collab_suggestions_remove.sql (liveworkspace/docs/specs/004-index/blueprints/inbox.md, Work Tracker 1856):
// collab_suggestions is rebuilt so its CHECK takes `remove` as well as `replace` and `append`, every row and both
// indexes kept, on a database made by every migration before it.

const MIGRATION = '0041_collab_suggestions_remove.sql';
const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url).href);
const FILES = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const SQL = readFileSync(MIGRATIONS + MIGRATION, 'utf8');

const count = (sql: DatabaseSync, query: string) =>
  Number((sql.prepare(`SELECT count(*) AS n FROM ${query}`).get() as { n: number }).n);

const insert = (sql: DatabaseSync, id: string, kind: string) =>
  sql.exec(`INSERT INTO collab_suggestions (app, item_id, tab_id, tab_name, suggestion_id, owner_id, agent, reason,
      kind, before_text, after_text, created_at)
    VALUES ('liveknowledge', 'kb', 'p1', 'Rota', '${id}', NULL, 'Claude', '', '${kind}', 'Mondays', '', 9)`);

// Up to 0040, with a replace on a page owned by name and an append on one naming no one.
function before(): DatabaseSync {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  for (const file of FILES.filter((f) => f < MIGRATION)) {
    sql.exec(readFileSync(MIGRATIONS + file, 'utf8'));
  }
  sql.exec(`
    INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, created_at, updated_at) VALUES
      ('kb', 'liveknowledge', 'knowledgebase', 'u1', NULL, 'p:u1', 'Wiki', 1, 1);
    INSERT INTO collab_suggestions (app, item_id, tab_id, tab_name, suggestion_id, owner_id, agent, reason, kind,
        before_text, after_text, created_at) VALUES
      ('liveknowledge', 'kb', 'p1', 'Rota', 'sg-1', 'u2', 'Claude', 'It moved.', 'replace', 'Mondays', 'Tuesdays', 5),
      ('liveknowledge', 'kb', 'p2', 'On call', 'sg-2', NULL, 'Claude', '', 'append', '', '## Escalation', 7);
  `);
  return sql;
}

// As D1 runs a migration file: one transaction, foreign keys on.
function migrate(sql: DatabaseSync): void {
  sql.exec('BEGIN');
  sql.exec(SQL);
  sql.exec('COMMIT');
}

describe(MIGRATION, () => {
  it('refused a removal before it', () => {
    expect(() => insert(before(), 'sg-3', 'remove')).toThrow(/CHECK constraint failed/);
  });

  it('keeps every suggestion, and takes a removal', () => {
    const sql = before();
    const rows = sql.prepare('SELECT * FROM collab_suggestions ORDER BY suggestion_id').all();
    migrate(sql);
    expect(sql.prepare('SELECT * FROM collab_suggestions ORDER BY suggestion_id').all()).toEqual(
      rows,
    );
    insert(sql, 'sg-3', 'remove');
    expect(count(sql, `collab_suggestions WHERE kind = 'remove'`)).toBe(1);
    expect(() => insert(sql, 'sg-4', 'rewrite')).toThrow(/CHECK constraint failed/);
    expect(count(sql, "sqlite_master WHERE name = 'collab_suggestions_next'")).toBe(0);
    expect(foreignKeyProblems(sql)).toEqual([]);
  });

  it('keeps both indexes, and its rows still go with their item', () => {
    const sql = before();
    migrate(sql);
    const columns = (index: string) =>
      (
        sql.prepare(`SELECT name, desc FROM pragma_index_xinfo(?) WHERE key = 1`).all(index) as {
          name: string;
          desc: number;
        }[]
      ).map((c) => `${c.name}${c.desc ? ' DESC' : ''}`);
    expect(columns('collab_suggestions_owner')).toEqual(['owner_id', 'created_at DESC']);
    expect(columns('collab_suggestions_item')).toEqual(['item_id', 'owner_id', 'created_at DESC']);
    sql.exec(`DELETE FROM items WHERE id = 'kb'`);
    expect(count(sql, 'collab_suggestions')).toBe(0);
  });

  it('runs on D1: no compound SELECT, no bound parameters', () => {
    expect(() => assertD1Compound(SQL)).not.toThrow();
    expect(SQL).not.toMatch(/\?|\bUNION\b/i);
  });
});
