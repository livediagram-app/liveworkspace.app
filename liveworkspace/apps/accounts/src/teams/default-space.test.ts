// A person's default space for new files (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default space").
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { addUser, testD1 } from '../test-d1.ts';
import { defaultSpaceStatements, readDefaultSpace, setDefaultSpace } from './default-space.ts';
import { ownSpaceStatements, pointAwayStatement } from './own-space.ts';

const ADA = 'user_ada';
const OWN = `my_${ADA}`;
let db: D1Database;
let sql: DatabaseSync;

const joined = (space: string, at: number, status = 'joined') => {
  sql
    .prepare(
      `INSERT OR IGNORE INTO team (id, name, createdAt, updatedAt, rev) VALUES (?, ?, 1, 1, 1)`,
    )
    .run(space, space);
  sql
    .prepare(
      `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
       VALUES (?, ?, ?, 'ada@example.com', 'member', ?, ?, 1, 1)`,
    )
    .run(`${space}-ada`, space, ADA, status, at);
};
const out = async (space: string) => {
  sql
    .prepare(`UPDATE team_member SET status = 'removed' WHERE teamId = ? AND userId = ?`)
    .run(space, ADA);
  await pointAwayStatement(db, space, 9).run();
};
const converted = () => db.batch(ownSpaceStatements(db, ADA, OWN, { now: 50, readyAt: 50 }));

beforeEach(() => {
  ({ db, sql } = testD1());
  addUser(sql, { id: ADA, email: 'ada@example.com' });
});

describe('the default space', () => {
  it('is their own to begin with, converted or not', async () => {
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: null, ask: false, own: OWN });
    await converted();
    joined('works', 1);
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: null, ask: false, own: OWN });
  });

  it('is the one they pick, of those they are in', async () => {
    joined('works', 1);
    joined('asked', 1, 'invited');
    expect(await setDefaultSpace(db, ADA, 'works')).toEqual({
      ok: true,
      value: { id: 'works', ask: false },
    });
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: 'works', ask: false, own: OWN });
    for (const space of ['asked', 'nowhere'])
      expect(await setDefaultSpace(db, ADA, space)).toMatchObject({ status: 404 });
    expect(await setDefaultSpace(db, ADA, 7)).toMatchObject({ status: 400 });
    for (const own of [null, 'personal', OWN]) {
      await setDefaultSpace(db, ADA, 'works');
      expect(await setDefaultSpace(db, ADA, own)).toEqual({
        ok: true,
        value: { id: null, ask: false },
      });
      expect(await readDefaultSpace(db, ADA)).toMatchObject({ id: null });
    }
  });

  it('goes back to their own in the batch that takes it, where that is what they picked', async () => {
    joined('works', 1);
    await setDefaultSpace(db, ADA, 'works');
    const kept = { sql: '?', args: [0] };
    await db.batch(defaultSpaceStatements(db, ADA, 'personal', 5, kept));
    expect(await readDefaultSpace(db, ADA)).toMatchObject({ id: 'works' });
    await db.batch(defaultSpaceStatements(db, ADA, 'personal', 5));
    expect(await readDefaultSpace(db, ADA)).toMatchObject({ id: null, ask: false });
  });

  it('is their own until they pick again, once they are out of it, however long they have been in another', async () => {
    joined('older', 10);
    joined('works', 30);
    await db.batch(ownSpaceStatements(db, ADA, 'made-later', { now: 99, readyAt: 99 }));
    await setDefaultSpace(db, ADA, 'works');
    await out('works');
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: null, ask: true, own: 'made-later' });
  });

  it('is the one they have been in longest until they pick again, with no space of their own', async () => {
    joined('older', 10);
    joined('newer', 20);
    joined('works', 30);
    await setDefaultSpace(db, ADA, 'works');
    await out('works');
    // The My Work made for them is as old as their account.
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: null, ask: true, own: OWN });
    await converted();
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: null, ask: true, own: OWN });
    await out(OWN);
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: 'older', ask: true, own: null });
    expect(await setDefaultSpace(db, ADA, null)).toMatchObject({
      status: 409,
      error: 'no_own_space',
    });
    await setDefaultSpace(db, ADA, 'newer');
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: 'newer', ask: false, own: null });
  });

  it('is asked for when it was their own and they have none now', async () => {
    joined('works', 1);
    await converted();
    await out(OWN);
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: 'works', ask: true, own: null });
    // Nowhere at all: what is kept for their own, which nobody else reaches.
    await out('works');
    expect(await readDefaultSpace(db, ADA)).toEqual({ id: null, ask: true, own: null });
  });
});
