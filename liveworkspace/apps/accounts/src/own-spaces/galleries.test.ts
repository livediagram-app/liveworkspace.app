// Opening a personal gallery to the space it is in (liveworkspace/docs/specs/003-accounts/own-space.md "The gallery"): at
// once where nobody else is, and a week after its person was told where somebody is.
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env.ts';
import { addUser, testD1 } from '../test-d1.ts';
import { GALLERIES_DUE, GALLERY_NOTICE_MS, openGalleries } from './galleries.ts';
import type { OwnSpaceCall } from './services.ts';

const NOW = Date.UTC(2027, 1, 3, 12);
const DAY = 24 * 60 * 60 * 1000;
let sql: DatabaseSync;
let env: Env;
let mails: { to: string; subject: string; text: string }[];
let asked: string[];
let up: boolean;
let mailUp: boolean;

const call: OwnSpaceCall = async (service, op, who) => {
  asked.push(`${service} ${op} ${who.personId} ${who.ownSpaceId}`);
  return up ? {} : null;
};
const run = (now = NOW) =>
  openGalleries(env, call, now, async (_, mail) => {
    if (!mailUp) throw new Error('down');
    mails.push(mail);
  });
const space = (person: string, name: string) => {
  const id = `my_${person}`;
  sql
    .prepare(
      'INSERT INTO team (id, name, createdAt, updatedAt, rev, madeForPerson) VALUES (?, ?, 1, 1, 1, 1)',
    )
    .run(id, name);
  sql
    .prepare(
      'INSERT INTO own_space (person_id, space_id, made_at, ready_at, told_at) VALUES (?, ?, 1, 1, 1)',
    )
    .run(person, id);
  join(id, person);
};
const join = (team: string, person: string, status = 'joined') =>
  sql
    .prepare(
      `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
       VALUES (?, ?, ?, ?, 'admin', ?, 1, 1, 1)`,
    )
    .run(`${team}-${person}`, team, person, `${person}@example.com`, status);
const own = (person: string) =>
  sql
    .prepare(
      'SELECT gallery_told_at AS told, gallery_opened_at AS opened FROM own_space WHERE person_id = ?',
    )
    .get(person);

beforeEach(() => {
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  const d1 = testD1();
  sql = d1.sql;
  env = { AUTH_DB: d1.db, BASE_URL: 'https://liveworkspace.app' } as Env;
  mails = [];
  asked = [];
  up = mailUp = true;
  for (const id of ['user_ada', 'user_bea']) addUser(sql, { id, email: `${id}@example.com` });
  sql.exec('UPDATE "user" SET emailVerified = 1');
  space('user_ada', 'Ada’s <Space>');
});

describe('a space nobody else is in', () => {
  it('opens at once, with nobody told, and is looked at again a day later', async () => {
    join('my_user_ada', 'user_bea', 'invited');
    expect(await run()).toEqual({ opened: 1, told: 0 });
    expect(asked).toEqual(['media open user_ada my_user_ada']);
    expect(await run(NOW + DAY - 1)).toEqual({ opened: 0, told: 0 });
    // Somebody has joined since: the warning said it, so nothing more is.
    sql.exec("UPDATE team_member SET status = 'joined'");
    expect(await run(NOW + DAY)).toEqual({ opened: 1, told: 0 });
    expect(mails).toEqual([]);
  });

  it('is tried again while media can’t take it', async () => {
    up = false;
    expect(await run()).toEqual({ opened: 0, told: 0 });
    expect(own('user_ada')).toEqual({ told: null, opened: null });
    up = true;
    expect(await run()).toEqual({ opened: 1, told: 0 });
  });

  it('waits until every service has taken the space, and while it is deleted', async () => {
    sql.exec('UPDATE own_space SET told_at = NULL');
    expect(await run()).toEqual({ opened: 0, told: 0 });
    sql.exec('UPDATE own_space SET told_at = 1');
    sql.exec('UPDATE team SET deletedAt = 1');
    expect(await run()).toEqual({ opened: 0, told: 0 });
  });
});

describe('a space others are in', () => {
  beforeEach(() => join('my_user_ada', 'user_bea'));

  it('tells its person first, once, and opens a week later', async () => {
    expect(await run()).toEqual({ opened: 0, told: 1 });
    expect(asked).toEqual([]);
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({
      to: 'user_ada@example.com',
      subject: 'Everyone in Ada’s <Space> will see your picture gallery from February 10, 2027',
    });
    expect(mails[0]!.text).toContain('explorer/team?id=my_user_ada');
    expect(mails[0]!.text).not.toContain('user_bea');
    expect(await run(NOW + GALLERY_NOTICE_MS - 1)).toEqual({ opened: 0, told: 0 });
    expect(await run(NOW + GALLERY_NOTICE_MS)).toEqual({ opened: 1, told: 0 });
    expect(mails).toHaveLength(1);
  });

  it('never opens it while the email can’t be sent, and sends it next time', async () => {
    mailUp = false;
    expect(await run()).toEqual({ opened: 0, told: 0 });
    expect(own('user_ada')).toEqual({ told: null, opened: null });
    mailUp = true;
    expect(await run(NOW + 30 * DAY)).toEqual({ opened: 0, told: 1 });
  });

  it('leaves it as it is when its person’s address was never confirmed', async () => {
    sql.exec('UPDATE "user" SET emailVerified = 0');
    expect(await run()).toEqual({ opened: 0, told: 0 });
    expect(asked).toEqual([]);
  });
});

it('finds who is due by an index', () => {
  const plan = sql
    .prepare(`EXPLAIN QUERY PLAN ${GALLERIES_DUE}`)
    .all(NOW, NOW, 50)
    .map((r) => String((r as { detail: string }).detail));
  expect(plan.some((line) => line.includes('own_space_gallery'))).toBe(true);
  expect(plan.some((line) => /^SCAN|TEMP B-TREE/.test(line))).toBe(false);
});
