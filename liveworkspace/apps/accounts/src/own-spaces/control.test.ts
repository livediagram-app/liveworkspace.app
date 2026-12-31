import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { addUser, testD1 } from '../test-d1.ts';
import {
  type Action,
  askedFor,
  askNextSql,
  askSql,
  BATCH_MAX,
  CLEAR_SQL,
  RETRY_SQL,
  showSql,
  STATUS_SQL,
  switchSql,
} from './control.ts';

let sql: DatabaseSync;
beforeEach(() => {
  sql = testD1().sql;
  for (const id of ['user_a', 'user_b', 'user_c']) addUser(sql, { id, email: `${id}@example.com` });
});
const rows = (text: string) => sql.prepare(text).all() as Record<string, unknown>[];
const queue = () =>
  rows('SELECT person_id, action, state, tries FROM own_space_job ORDER BY person_id');

const clear = () => CLEAR_SQL.flatMap((text) => rows(text)).map((r) => r['person_id']);

describe('the switches', () => {
  it('turn on and off, and keep when they last changed', () => {
    sql.exec(switchSql('signups', true, 1));
    sql.exec(switchSql('signups', true, 2));
    expect(rows('SELECT name, is_on, changed_at FROM own_space_switch')).toEqual([
      { name: 'signups', is_on: 1, changed_at: 1 },
    ]);
    sql.exec(switchSql('signups', false, 3));
    expect(rows('SELECT is_on, changed_at FROM own_space_switch')).toEqual([
      { is_on: 0, changed_at: 3 },
    ]);
    expect(() => switchSql("job'; DROP TABLE team; --", true, 1)).toThrow();
  });
});

describe('asking for accounts', () => {
  it('takes only ids, and never restarts one that is moving', () => {
    sql.exec(askSql(['user_a', 'user_b'], 'convert', 1));
    sql.exec("UPDATE own_space_job SET state = 'converting' WHERE person_id = 'user_a'");
    sql.exec("UPDATE own_space_job SET state = 'done', tries = 2 WHERE person_id = 'user_b'");
    sql.exec(askSql(['user_a', 'user_b'], 'put_back', 2));
    expect(queue()).toEqual([
      { person_id: 'user_a', action: 'convert', state: 'converting', tries: 0 },
      { person_id: 'user_b', action: 'put_back', state: 'queued', tries: 0 },
    ]);
    for (const wrong of [[], ["user_a'); DROP TABLE team; --"], ['team_1']])
      expect(() => askSql(wrong, 'convert', 1)).toThrow();
  });

  it('takes the next ones not asked for or converted, those only counted among them', () => {
    sql.exec(
      "INSERT INTO own_space (person_id, space_id, made_at, ready_at) VALUES ('user_a', 'my_user_a', 1, 1)",
    );
    sql.exec(askNextSql(10, false, 'dry_run', 1));
    expect(queue().map((r) => r['person_id'])).toEqual(['user_b', 'user_c']);
    sql.exec("UPDATE own_space_job SET state = 'counted'");
    sql.exec(askNextSql(1, false, 'convert', 2));
    expect(queue()).toEqual([
      { person_id: 'user_b', action: 'convert', state: 'queued', tries: 0 },
      { person_id: 'user_c', action: 'dry_run', state: 'counted', tries: 0 },
    ]);
    sql.exec("INSERT INTO guest_seen (guest_id, seen_at) VALUES ('guest_1', 1)");
    sql.exec(askNextSql(5, true, 'convert', 3));
    expect(queue().some((r) => r['person_id'] === 'guest_1')).toBe(true);
    for (const n of [0, -1, 1.5, BATCH_MAX + 1, Number.NaN])
      expect(() => askNextSql(n, false, 'convert', 1)).toThrow();
  });

  it('is taken back only before anything moves, and tried again when it gave up', () => {
    sql.exec(askSql(['user_a', 'user_b', 'user_c'], 'convert', 1));
    sql.exec("UPDATE own_space_job SET state = 'converting', tries = 5 WHERE person_id = 'user_a'");
    sql.exec("UPDATE own_space_job SET state = 'waiting' WHERE person_id = 'user_b'");
    clear();
    expect(queue()).toMatchObject([
      { person_id: 'user_a', state: 'converting', tries: 5 },
      { person_id: 'user_b', state: 'cleared' },
    ]);
    sql.exec(RETRY_SQL);
    expect(queue()[0]).toMatchObject({ person_id: 'user_a', state: 'converting', tries: 0 });
  });
});

describe('an account whose space was made', () => {
  const made = (id: string, ready: number | null = null) =>
    sql
      .prepare('INSERT INTO own_space (person_id, space_id, made_at, ready_at) VALUES (?, ?, 1, ?)')
      .run(id, `my_${id}`, ready);
  const job = (id: string, state: string, more = '') =>
    sql.exec(`INSERT INTO own_space_job (person_id, state, queued_at, made_at, old_name) VALUES ('${id}', '${state}', 1, 1, 'Hers');
      ${more && `UPDATE own_space_job SET ${more} WHERE person_id = '${id}'`}`);
  const left = () => rows(STATUS_SQL.left)[0]!;

  it('and cleared while it waited is listed, asked for by the next batch, and keeps its old name', () => {
    made('user_a');
    job('user_a', 'waiting');
    expect(left()).toMatchObject({ accounts_not_started: 2, space_made_and_nothing_asked: 0 });
    expect(clear()).toEqual(['user_a']);
    expect(left()).toMatchObject({ accounts_not_started: 2, space_made_and_nothing_asked: 1 });
    expect(rows(askNextSql(5, false, 'convert', 2)).map((r) => r['person_id'])).toContain('user_a');
    expect(
      rows("SELECT state, made_at, old_name FROM own_space_job WHERE person_id = 'user_a'"),
    ).toEqual([{ state: 'queued', made_at: 1, old_name: 'Hers' }]);
  });

  it('is found with no row at all, or one only counted since, but not once it was put back or is under way', () => {
    for (const id of ['user_a', 'user_b', 'user_c']) made(id);
    job('user_b', 'counted');
    job('user_c', 'put_back', "action = 'put_back'");
    expect(left()).toMatchObject({ space_made_and_nothing_asked: 2 });
    expect(rows(askNextSql(5, false, 'convert', 2)).map((r) => r['person_id'])).toEqual([
      'user_a',
      'user_b',
    ]);
    // One given a space at sign-up, waiting for its older tokens, is no job's.
    sql.exec('DELETE FROM own_space; DELETE FROM own_space_job');
    made('user_a', 5);
    expect(left()).toMatchObject({ space_made_and_nothing_asked: 0 });
  });

  it('goes back to what it last was when what was asked of it since is taken back', () => {
    made('user_a', 5);
    job('user_a', 'queued', `action = 'put_back', before = '{}', after = '{}'`);
    made('user_b');
    job('user_b', 'queued', `before = '{}', after = '{}'`);
    made('user_c');
    job('user_c', 'queued', `action = 'put_back', before = '{}'`);
    expect(clear()).toHaveLength(3);
    expect(queue()).toEqual([
      { person_id: 'user_a', action: 'convert', state: 'done', tries: 0 },
      { person_id: 'user_b', action: 'put_back', state: 'put_back', tries: 0 },
      { person_id: 'user_c', action: 'convert', state: 'converting', tries: 5 },
    ]);
  });
});

it('puts back one that gave up part way, and says how many of those named it asked for', () => {
  sql.exec(askSql(['user_a', 'user_b'], 'convert', 1));
  sql.exec("UPDATE own_space_job SET state = 'converting', tries = 4");
  const asks = (ids: string[], action: Action) => askedFor(rows(askSql(ids, action, 2)), ids);
  expect(asks(['user_a'], 'put_back')).toContain('Asked for 0 of the 1 named. Not asked for');
  sql.exec("UPDATE own_space_job SET tries = 5 WHERE person_id = 'user_a'");
  expect(asks(['user_a'], 'convert')).toContain('Asked for 0 of the 1');
  const said = asks(['user_a', 'user_b', 'user_c', 'user_c'], 'put_back');
  expect(said).toContain('Asked for 2 of the 3 named.');
  expect(said).toMatch(/: user_b$/);
  expect(asks(['user_a'], 'put_back')).toBe('Asked for 1 of the 1 named.');
  expect(askedFor(rows(askNextSql(5, false, 'convert', 3)), 5)).toBe(
    'Asked for 0 of the 5 it may.',
  );
});

it('reports how it stands, with the files only their owner sees', () => {
  sql.exec(askSql(['user_a'], 'convert', 1));
  sql.exec(
    `UPDATE own_space_job SET state = 'done', ms = 900, after = '{"index":{"alone":2}}' WHERE person_id = 'user_a'`,
  );
  for (const text of Object.values(STATUS_SQL)) expect(() => rows(text)).not.toThrow();
  expect(rows(STATUS_SQL.alone)).toEqual([{ person_id: 'user_a', files: 2 }]);
  expect(rows(STATUS_SQL.left)).toMatchObject([{ accounts_not_started: 3 }]);
  expect(rows(STATUS_SQL.job)).toMatchObject([{ state: 'done', accounts: 1, average_ms: 900 }]);
  expect(rows(showSql('user_a'))).toHaveLength(1);
});
