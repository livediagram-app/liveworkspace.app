import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { assertD1Compound } from '@liveworkspace/api-kit/d1-compound-guard';
import { APP_KINDS, APPS, FILE_APP, FILE_KIND } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import {
  compare,
  foreignKeyProblems,
  hasLatestRebuild,
  itemsDescendants,
  LATEST_REBUILD_MIGRATION,
  rowCounts,
  snapshot,
} from '../scripts/items-rebuild-check';

// 0055_items_files.sql (liveworkspace/docs/specs/006-media/files.md, liveworkspace/docs/specs/004-index/blueprints/
// items.md "Rebuilding items"): items takes an uploaded file, and the rebuild keeps every row of items and of every table
// that cascades from it, with their indexes, foreign keys and cascades.

const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url).href);
const FILES = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const REBUILD = readFileSync(MIGRATIONS + LATEST_REBUILD_MIGRATION, 'utf8');

function migrated(upTo: (file: string) => boolean): DatabaseSync {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  for (const file of FILES.filter(upTo)) sql.exec(readFileSync(MIGRATIONS + file, 'utf8'));
  return sql;
}

// As D1 runs a migration file: one transaction, foreign keys on.
function rebuild(sql: DatabaseSync): void {
  sql.exec('BEGIN');
  sql.exec(REBUILD);
  sql.exec('COMMIT');
}

const count = (sql: DatabaseSync, query: string) =>
  Number((sql.prepare(`SELECT count(*) AS n FROM ${query}`).get() as { n: number }).n);

// Two scopes' folders, an item of every app (a livemanage person among them), and rows in every table that references items (directly or through another that
// does), plus some in tables the rebuild leaves alone.
function seed(sql: DatabaseSync): void {
  sql.exec(`
    INSERT INTO folders (id, name, parent_id, owner_id, team_id, scope, created_at, updated_at) VALUES
      ('f1', 'Work', NULL, 'u1', NULL, 'p:u1', 1, 1),
      ('f3', 'Team', NULL, 'u2', 't1', 't:t1', 3, 3);
    INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, source, intent, summary, created_at,
                       updated_at, trashed_at, trash_reason, empty_swept_for, archived_at, content_at) VALUES
      ('i1', 'livediagram', 'canvas', 'u1', NULL, 'p:u1', 'f1', 'Flow', 'person', NULL, '{"hasContent":1}', 10, 11,
       NULL, NULL, NULL, NULL, 11),
      ('i2', 'liveplanner', 'plan', 'u1', NULL, 'p:u1', NULL, 'Plan', 'ai', 'roadmap', '{}', 12, 13, NULL, NULL, NULL,
       14, NULL),
      ('i3', 'livedocuments', 'document', 'u2', 't1', 't:t1', 'f3', 'Doc', NULL, NULL, '{"hasContent":0}', 14, 15,
       16, 'empty', 15, NULL, NULL),
      ('i4', 'livehuddle', 'space', 'u2', 't1', 't:t1', NULL, 'Space ''quoted''', 'template', NULL, '{}', 17,
       9007199254740993, 18, 'deleted', NULL, NULL, NULL),
      ('i5', 'livedesign', 'design', 'u1', NULL, 'p:u1', NULL, 'Poster', NULL, NULL, '{}', 19, 19, NULL, NULL, NULL,
       NULL, NULL),
      ('i6', 'liveknowledge', 'knowledgebase', 'u2', 't1', 't:t1', 'f3', 'Handbook', NULL, NULL, '{}', 20, 20, NULL,
       NULL, NULL, NULL, NULL),
      ('i7', 'livesites', 'site', 'u2', 't1', 't:t1', NULL, 'Studio', NULL, NULL, '{}', 21, 21, NULL, NULL, NULL,
       NULL, NULL),
      ('i8', 'livemanage', 'person', 'u1', NULL, 'p:u1', NULL, 'Sam Rivers', NULL, NULL, '{"people":1}', 22, 23, NULL,
       NULL, NULL, NULL, 23);
    UPDATE items SET made_by = 'u3', purge_at = 19 WHERE id = 'i4';
    INSERT INTO opens (person_id, item_id, last_opened_at, hidden) VALUES
      ('u1', 'i1', 30, 0), ('u1', 'i2', 0, 1), ('u2', 'i3', 31, 0), ('u1', 'i8', 32, 0);
    INSERT INTO use_days (person_id, item_id, day, opens) VALUES
      ('u1', 'i1', 20000, 3), ('u1', 'i1', 20001, 1), ('u2', 'i3', 20001, 7);
    INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at) VALUES
      ('e1', 'livediagram', 'i1', 'u1', NULL, 'created', 'Flow', NULL, 40),
      ('e2', 'liveplanner', 'i2', 'u1', 'Ann', 'renamed', 'Plan', '{"from":"Old"}', 41),
      ('e3', 'liveworkspace', NULL, 'u2', NULL, 'team_joined', 'Team', NULL, 42),
      ('e4', 'livemanage', 'i8', 'u1', NULL, 'created', 'Sam Rivers', NULL, 43);
    INSERT INTO share_links (code, item_id, level, tab_id, expiry, expires_at, created_at, public) VALUES
      ('c1', 'i1', 'view', NULL, 'never', NULL, 70, 0), ('c2', 'i1', 'edit', 'tab-1', 'week', 999, 71, 0),
      ('c3', 'i3', 'participate', NULL, 'month', 1000, 72, 1);
    INSERT INTO share_passwords (item_id, hash, updated_at) VALUES ('i1', 'pbkdf2-sha256$1$s$h', 80);
    INSERT INTO shared_with (person_id, item_id, share_code, last_seen) VALUES
      ('u2', 'i1', 'c1', 90), ('u3', 'i3', 'c3', 91);
    INSERT INTO placement_defaults (person_id, default_key, folder_id, updated_at) VALUES ('u1', 'mode:plan', 'f1', 100);
    INSERT INTO collab_threads (app, item_id, tab_id, tab_name, element_id, element_label, resolved, comment_count,
                                participant_ids, mentioned_ids, latest_text, latest_author_name, latest_author_color,
                                card, first_at, latest_at, latest_author_id, mentioned_by) VALUES
      ('livediagram', 'i1', 't1', 'Main', 'el1', 'Box', 0, 2, '["u1"]', '[]', 'Hi', 'Ann', '#f00', NULL, 110, 111,
       'u1', '{}'),
      ('liveplanner', 'i2', '~cards', '', 'card1', 'Card', 1, 1, '[]', '["u2"]', 'Done', 'Bo', '', '{"board":"b"}',
       112, 113, NULL, '{"u2":"u1"}');
    INSERT INTO collab_thread_people (app, item_id, tab_id, element_id, person_id) VALUES
      ('livediagram', 'i1', 't1', 'el1', 'u1'), ('liveplanner', 'i2', '~cards', 'card1', 'u2');
    INSERT INTO collab_actions (app, item_id, tab_id, tab_name, element_id, action_id, element_label, name, description,
                                status, assignee_id, assignee_name, assigner_id, assigner_name, team_id, card,
                                created_at, updated_at) VALUES
      ('livediagram', 'i1', 't1', 'Main', 'el1', 'a1', 'Box', 'Fix', '', 'open', 'u2', 'Bo', 'u1', 'Ann', NULL, NULL,
       120, 121);
    INSERT INTO collab_forms (app, item_id, tab_id, heading, board_tab_id, responses, latest_at, code) VALUES
      ('liveplanner', 'i2', 'form1', 'Sign up', 'board1', 4, 130, 'code-1');
    INSERT INTO collab_form_reads (person_id, item_id, tab_id, seen) VALUES ('u1', 'i2', 'form1', 3);
    INSERT INTO purge_tombstones (item_id, app, created_at) VALUES ('gone', 'livediagram', 140);
    INSERT INTO webhooks (id, item_id, kind, name, url_sealed, host, events, created_by, created_at) VALUES
      ('w1', 'i1', 'json', 'Hook', 'sealed', 'example.com', ',livediagram:renamed,', 'u1', 150);
    INSERT INTO webhook_deliveries (id, webhook_id, event_id, type, app, item_id, title, occurred_at, next_at) VALUES
      (7, 'w1', 'e1', 'renamed', 'livediagram', 'i1', 'Flow', 40, 41);
    INSERT INTO access_requests (id, item_id, requester_id, requester_name, note, state, asked_at) VALUES
      ('r1', 'i1', 'u3', 'Cy', 'Please', 'open', 160);
    INSERT INTO approvals (id, item_id, requested_by, note, due_day, snapshot_id, state, created_at) VALUES
      ('ap1', 'i3', 'u2', NULL, '2026-12-01', 's1', 'open', 170);
    INSERT INTO approval_people (approval_id, person_id, position, decision) VALUES
      ('ap1', 'u1', 0, 'pending'), ('ap1', 'u3', 1, 'approved');
    INSERT INTO connections (id, host_item_id, host_tab_id, target_item_id, share_code, pair_id, created_at,
                             confirmed_at) VALUES
      ('k1', 'i1', 'tab-1', 'i2', 'c1', NULL, 180, 181),
      ('k2', 'i2', NULL, 'i1', NULL, 'k1', 182, NULL);
    INSERT INTO automation_notices (id, person_id, app, item_id, rule, text, at) VALUES
      ('n1', 'u1', 'liveplanner', 'i2', 'rule-1', 'Stopped', 190);
    INSERT INTO collab_suggestions (app, item_id, tab_id, tab_name, suggestion_id, owner_id, agent, reason, kind,
                                    before_text, after_text, created_at) VALUES
      ('livedocuments', 'i3', 't1', 'Doc', 's1', 'u2', 'Claude', 'Clearer', 'replace', 'Old', 'New', 200);
    INSERT INTO diagram_sends (id, source_id, ref, diagram_id, diagram_tab_id, at) VALUES
      ('d1', 'i2', 'card1', 'i1', 'tab-1', 210);
    INSERT INTO item_courses (item_id, course_id, app, title, steps, due_at, audience, asked_by, asked_at,
                              description) VALUES
      ('i3', 'c1', 'liveknowledge', 'Onboarding', 3, NULL, 'team', 'u2', 220, 'Start here');
    INSERT INTO item_course_audience (member, item_id, course_id, asked_at) VALUES ('u1', 'i3', 'c1', 221);
    INSERT INTO item_course_learners (item_id, course_id, person_id, done, total, started_at, passed_at) VALUES
      ('i3', 'c1', 'u1', 1, 3, 222, NULL);
    INSERT INTO item_course_sign_offs (item_id, course_id, question_id, learner_id, step_id, learner_name, signer_id,
                                       what, asked_at) VALUES
      ('i3', 'c1', 'q1', 'u1', 'step1', 'Ann', 'u2', 'Shadowed a call', 223);
    INSERT INTO item_updates (item_id, update_id, app, tab_id, tab_name, kinds, actors, actor_count, count, first_at,
                              latest_at) VALUES
      ('i1', 'up1', 'livediagram', 't1', 'Main', '["edited"]', '["Ann"]', 1, 2, 230, 231);
    INSERT INTO item_update_people (person_id, item_id, update_id, latest_at) VALUES ('u2', 'i1', 'up1', 232);
    INSERT INTO site_sources (site_id, source_id, person_id, chain, chain_at) VALUES
      ('i1', 'i2', 'u1', 'ch1', 233), ('i1', 'f1', 'u1', NULL, NULL);
    INSERT INTO knowledge_sends (id, source_id, source_tab_id, elements, kb_id, page_id, page_title, place_link, at)
      VALUES ('ks1', 'i1', 'tab-1', '["el1"]', 'i3', 'p1', 'Page', 'https://example.com/p1', 240);
    INSERT INTO pins (person_id, item_id, position, pinned_at) VALUES ('u1', 'i1', 0, 250), ('u1', 'i2', 1, 251);
    INSERT INTO plan_sends (id, source_id, ref, kind, plan_id, card_id, card_title, column_name, done, gone, at,
                            updated_at) VALUES
      ('ps1', 'i1', 'el1', 'action', 'i2', 'card2', 'Fix', 'To Do', 0, 0, 260, 261);
    INSERT INTO share_sign_in (item_id, require_account, domains, updated_at) VALUES ('i1', 1, 'example.com', 270);
    INSERT INTO item_calls (id, item_id, space_id, host_id, share_code, people, names, started_at, live_at, ended_at,
                            summary_item_id, summary_link, summary_title, plan_id, updated_at, chosen, made) VALUES
      ('call1', 'i1', 'i4', 'u1', 'c1', 2, '["Ann","Bo"]', 280, 281, NULL, NULL, NULL, NULL, 'i2', 282, 1, 0);
    INSERT INTO item_call_invites (id, call_id, person_id, by_name, at) VALUES ('inv1', 'call1', 'u2', 'Ann', 283);
  `);
}

describe(LATEST_REBUILD_MIGRATION, () => {
  it('comes after every migration that changes items or references it', () => {
    // A database that already has those would otherwise be rebuilt from an older shape, and lose what they added.
    const touching = FILES.filter((f) =>
      /REFERENCES items\b|ALTER TABLE items\b/.test(readFileSync(MIGRATIONS + f, 'utf8')),
    );
    expect(touching.at(-1)).toBe(LATEST_REBUILD_MIGRATION);
  });

  it('drops children before their parents, and makes parents before their children', () => {
    const before = migrated((f) => f < LATEST_REBUILD_MIGRATION);
    const named = (pattern: RegExp) => [...REBUILD.matchAll(pattern)].map((m) => m[1]!);
    const dropped = named(/^DROP TABLE (?!aside_)(\w+);/gm);
    const made = named(/^CREATE TABLE (?!aside_)(\w+) \(/gm).map((t) =>
      t === 'items_next' ? 'items' : t,
    );
    expect(dropped).toEqual([...made].reverse());
    for (const table of itemsDescendants(before)) {
      const parents = before.prepare(`PRAGMA foreign_key_list(${table})`).all() as {
        table: string;
      }[];
      for (const { table: parent } of parents)
        if (parent !== table)
          expect(made.indexOf(parent), `${parent} before ${table}`).toBeLessThan(
            made.indexOf(table),
          );
    }
  });

  it('rebuilds every table that references items, and no other', () => {
    const before = migrated((f) => f < LATEST_REBUILD_MIGRATION);
    const carried = [...REBUILD.matchAll(/^CREATE TABLE (\w+) \(/gm)].map((m) => m[1]!).sort();
    // A table that later comes to reference items must be carried by the next rebuild too.
    expect(carried).toEqual(['items_next', ...itemsDescendants(before)].sort());
  });

  it('keeps every row, column, foreign key, CHECK and index', () => {
    const sql = migrated((f) => f < LATEST_REBUILD_MIGRATION);
    seed(sql);
    const before = snapshot(sql);
    // Every table the rebuild touches has rows in it.
    for (const table of ['items', ...itemsDescendants(sql)])
      expect(before.tables[table]!.rows, table).toBeGreaterThan(0);
    // And items has one of every app and kind there is before files.
    const kinds = sql.prepare(`SELECT app, kind FROM items ORDER BY id`).all();
    for (const app of APPS) expect(kinds).toContainEqual({ app, kind: APP_KINDS[app] });

    rebuild(sql);
    const after = snapshot(sql);
    expect(compare(before, after)).toEqual([]);
    expect(rowCounts(after)).toEqual(rowCounts(before));
    expect(foreignKeyProblems(sql)).toEqual([]);
    // Only items' two CHECKs widened.
    expect(after.tables.items!.checks).toEqual(
      before.tables.items!.checks.map((c) =>
        c
          .replace("'livemanage')", "'livemanage', 'liveworkspace')")
          .replace("'person')", "'person', 'file')"),
      ),
    );
    // Nothing is left aside.
    expect(Object.keys(after.tables).filter((t) => /^aside_|_next$/.test(t))).toEqual([]);
  });

  it('still cascades from items, approvals, webhooks, share links and folders', () => {
    const sql = migrated((f) => f < LATEST_REBUILD_MIGRATION);
    seed(sql);
    rebuild(sql);
    sql.exec(`DELETE FROM share_links WHERE code = 'c1'`);
    expect(count(sql, `connections WHERE id = 'k1' AND share_code IS NULL`)).toBe(1);
    sql.exec(`DELETE FROM items WHERE id = 'i1'`);
    for (const table of itemsDescendants(sql)) {
      const column = sql
        .prepare(
          `SELECT name FROM pragma_table_info('${table}') WHERE name IN ('item_id', 'host_item_id', 'site_id')`,
        )
        .get() as { name: string } | undefined;
      if (column) expect(count(sql, `${table} WHERE ${column.name} = 'i1'`), table).toBe(0);
    }
    expect(count(sql, 'webhooks')).toBe(0);
    expect(count(sql, 'webhook_deliveries')).toBe(0);
    // The connection the other way stays, its target and its pair cleared.
    expect(
      count(sql, `connections WHERE id = 'k2' AND target_item_id IS NULL AND pair_id IS NULL`),
    ).toBe(1);
    sql.exec(`DELETE FROM items WHERE id = 'i3'`);
    expect(count(sql, 'approvals')).toBe(0);
    expect(count(sql, 'approval_people')).toBe(0);
    // An event with no item stays.
    expect(count(sql, `events WHERE id = 'e3'`)).toBe(1);
    sql.exec(`DELETE FROM folders WHERE id = 'f1'`);
    expect(count(sql, 'items')).toBe(6);
  });

  it('takes a file and every app it took before, and still refuses an unknown app or kind', () => {
    const sql = migrated(() => true);
    const insert = (app: string, kind: string) =>
      sql.exec(`INSERT INTO items (id, app, kind, owner_id, scope, title, created_at, updated_at)
                VALUES ('${app}-${kind}', '${app}', '${kind}', 'u1', 'p:u1', 'T', 0, 0)`);
    insert(FILE_APP, FILE_KIND);
    for (const app of APPS) insert(app, APP_KINDS[app]);
    expect(() => insert('livenope', 'site')).toThrow(/CHECK constraint failed/);
    expect(() => insert('liveworkspace', 'nope')).toThrow(/CHECK constraint failed/);
  });

  it('runs on D1: no compound SELECT, no bound parameters', () => {
    expect(() => assertD1Compound(REBUILD)).not.toThrow();
    expect(REBUILD).not.toMatch(/\?\d*\b|\bUNION\b/);
  });
});

describe('the rehearsal on an export', () => {
  const itemsSql = (sql: DatabaseSync) =>
    (sql.prepare(`SELECT sql FROM sqlite_master WHERE name = 'items'`).get() as { sql: string })
      .sql;

  it('takes an export from before this rebuild, and refuses one that has it', () => {
    const sql = migrated((f) => f < LATEST_REBUILD_MIGRATION);
    expect(hasLatestRebuild(itemsSql(sql))).toBe(false);
    rebuild(sql);
    expect(hasLatestRebuild(itemsSql(sql))).toBe(true);
  });
});
