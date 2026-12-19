import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { formReportNetworkHash } from '../db/forms';
import { migratePlanSchema, PLAN_SCHEMA_VERSION } from './plan-schema';

// Step 53 (plan-schema.ts; docs/specs/030-forms/forms.md "Report This Form", Work Tracker 1943): a report filed before
// it kept the reporter's network itself; the step hashes each in place, and a link's distinct count reads the same.

function planBeforeHashing() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const exec = nodeItemSql(sql);
  migratePlanSchema((q) => exec.exec(q));
  sql.exec(`
    UPDATE _plan_schema SET version = 52;
    INSERT INTO form_links (code, project_id, tab_id, open, created_at) VALUES ('CODEa', 'p1', 't1', 1, 1);
    INSERT INTO form_links (code, project_id, tab_id, open, created_at) VALUES ('CODEb', 'p1', 't2', 1, 1);
    INSERT INTO form_reports (code, browser, network, reason, note, created_at) VALUES
      ('CODEa', 'browser-a', '198.51.100.0/24', 'spam', NULL, 1),
      ('CODEa', 'browser-b', '198.51.100.0/24', 'spam', NULL, 2),
      ('CODEa', 'browser-c', '2001:0db8:1234:5600::/56', 'phishing', 'it''s odd', 3),
      ('CODEb', 'browser-a', '198.51.100.0/24', 'spam', NULL, 4),
      ('CODEb', 'browser-d', 'not''an address', 'other', NULL, 5);
  `);
  return { sql, exec };
}

const distinct = (sql: DatabaseSync, code: string) =>
  (
    sql
      .prepare('SELECT COUNT(DISTINCT network) AS n FROM form_reports WHERE code = ?')
      .get(code) as { n: number }
  ).n;

describe('form reports’ networks hashed in place (step 53)', () => {
  it('hashes every stored network, salted with its code, and keeps each link’s distinct count', () => {
    const { sql, exec } = planBeforeHashing();
    expect([distinct(sql, 'CODEa'), distinct(sql, 'CODEb')]).toEqual([2, 2]);
    migratePlanSchema((q) => exec.exec(q));
    const rows = sql
      .prepare('SELECT code, browser, network, note FROM form_reports ORDER BY code, browser')
      .all() as { code: string; browser: string; network: string; note: string | null }[];
    expect(rows.map((r) => r.network)).toEqual([
      formReportNetworkHash('CODEa', '198.51.100.0/24'),
      formReportNetworkHash('CODEa', '198.51.100.0/24'),
      formReportNetworkHash('CODEa', '2001:0db8:1234:5600::/56'),
      formReportNetworkHash('CODEb', '198.51.100.0/24'),
      formReportNetworkHash('CODEb', "not'an address"),
    ]);
    for (const row of rows) expect(row.network).toMatch(/^[0-9a-f]{32}$/);
    // The same network on two forms is two values: nothing compares across forms.
    expect(rows[0]!.network).not.toBe(rows[3]!.network);
    expect(rows[2]!.note).toBe("it's odd");
    expect([distinct(sql, 'CODEa'), distinct(sql, 'CODEb')]).toEqual([2, 2]);
    expect(
      (sql.prepare('SELECT version FROM _plan_schema').get() as { version: number }).version,
    ).toBe(PLAN_SCHEMA_VERSION);
  });

  it('runs once: a later migrate leaves the hashes as they are', () => {
    const { sql, exec } = planBeforeHashing();
    migratePlanSchema((q) => exec.exec(q));
    const before = sql.prepare('SELECT network FROM form_reports ORDER BY code, browser').all();
    migratePlanSchema((q) => exec.exec(q));
    expect(sql.prepare('SELECT network FROM form_reports ORDER BY code, browser').all()).toEqual(
      before,
    );
  });
});
