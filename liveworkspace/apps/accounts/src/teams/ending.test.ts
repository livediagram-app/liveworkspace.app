// Deleting and leaving any space, and always having one (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The last
// space"): who may, and that no two things at once leave someone with no space, or a space with nobody to run it.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { convertEverywhere } from '../own-spaces/services.ts';
import { readyToClose } from '../own-spaces/settle.ts';
import {
  answerInvitation,
  createTeam,
  deleteTeam,
  inviteMember,
  isOwnSpaceUnsettled,
  leaveAllTeams,
  removeMember,
  setMemberRole,
  shareMyWork,
  teamsClaim,
  type Actor,
} from '../teams.ts';
import { addUser, testD1 } from '../test-d1.ts';
import { endingsOf, ownSpaceReady } from './ending.ts';
import type { DeletingWith } from './manage.ts';
import { makeOwnSpaces, ownSpaceStatements, readOwnSpace, reservedFor } from './own-space.ts';
import { ok, type Result } from './shared.ts';

const NAMES = ['ada', 'bea', 'cy', 'dan'] as const;
type Who = (typeof NAMES)[number];
const ID = (who: Who) => `user_${who}`;
const actor = (who: Who): Actor => ({ id: ID(who), email: `${who}@example.com`, name: who });
const OWN = (who: Who) => `my_${ID(who)}`;

let db: D1Database;
let sql: DatabaseSync;
let clock = 1_000;
const tick = () => (clock += 1_000);

/** Everyone converted, but `except`: each in a space of their own, which every service has. */
async function people(except: readonly Who[] = []) {
  ({ db, sql } = testD1());
  for (const who of NAMES)
    addUser(sql, { id: ID(who), email: `${who}@example.com`, name: `${who} b` });
  for (const who of NAMES)
    if (!except.includes(who))
      await db.batch(ownSpaceStatements(db, ID(who), OWN(who), { now: tick(), readyAt: clock }));
  sql.exec('UPDATE own_space SET told_at = 1');
}
beforeEach(() => people());

const value = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(result.error);
  return result.value;
};
const errorOf = async (result: Promise<Result<unknown>>) => {
  const got = await result;
  return got.ok ? 'ok' : got.error;
};
const makes = async (who: Who, name = 'Works') =>
  value(await createTeam(db, actor(who), name, tick(), null, null, null, true)).id;
const joins = async (who: Who, space: string, by: Who, role = 'member') => {
  const invited = value(
    await inviteMember(db, actor(by), space, `${who}@example.com`, role, tick()),
  );
  value(await answerInvitation(db, actor(who), invited.member.id, true, tick()));
};
const rowId = (who: Who, space: string) =>
  sql
    .prepare(`SELECT id FROM team_member WHERE teamId = ? AND userId = ? AND status = 'joined'`)
    .get(space, ID(who))?.['id'] as string;
const leaves = (who: Who, space: string) =>
  removeMember(db, actor(who), space, rowId(who, space), tick());
const removes = (by: Who, who: Who, space: string) =>
  removeMember(db, actor(by), space, rowId(who, space), tick());
/** Their own goes with every file they made, as if the index had counted them. */
const withFiles: DeletingWith = {
  asked: { files: 'delete', count: 0 },
  countFiles: async () => ok({ ticket: 't1' }),
};
const deletes = (who: Who, space: string, how: DeletingWith = withFiles) =>
  deleteTeam(db, actor(who), space, tick(), how);
const inSpaces = async (who: Who) => (await teamsClaim(db, ID(who))).map((t) => t.id);

/** What always holds, whatever ran beside what. */
function holds() {
  const all = <T>(query: string) => sql.prepare(query).all() as T[];
  const joined = `FROM team_member m JOIN team t ON t.id = m.teamId WHERE m.status = 'joined' AND t.deletedAt IS NULL`;
  expect(
    all(`SELECT u.id FROM "user" u WHERE EXISTS (SELECT 1 FROM own_space o WHERE o.person_id = u.id)
      AND NOT EXISTS (SELECT 1 ${joined} AND m.userId = u.id)`),
    'somebody has no space',
  ).toEqual([]);
  expect(
    all(`SELECT t.id FROM team t WHERE t.deletedAt IS NULL AND NOT EXISTS (
      SELECT 1 FROM team_member m WHERE m.teamId = t.id AND m.status = 'joined' AND m.role = 'admin')`),
    'a space has nobody to run it',
  ).toEqual([]);
  expect(
    all(`SELECT o.person_id FROM own_space o JOIN team t ON t.id = o.space_id
      WHERE NOT EXISTS (SELECT 1 ${joined} AND m.teamId = t.id AND m.userId = o.person_id)`),
    'somebody’s own space is one they are out of',
  ).toEqual([]);
  expect(
    all(`SELECT m.id FROM team_member m JOIN team t ON t.id = m.teamId
      WHERE t.deletedAt IS NOT NULL AND m.status IN ('joined', 'invited')`),
    'somebody is in a deleted space',
  ).toEqual([]);
}

describe('who may delete or leave', () => {
  it('is an admin to delete, anybody in it to leave, and never from their last', async () => {
    const works = await makes('ada');
    await joins('bea', works, 'ada');
    expect(await errorOf(deletes('bea', works))).toBe('admin_only');
    expect(await errorOf(deletes('cy', works))).toBe('not_found');
    expect(await errorOf(deletes('cy', OWN('cy')))).toBe('last_space');
    expect(await errorOf(leaves('cy', OWN('cy')))).toBe('last_space');
    // Someone taken out is nobody to it.
    value(await removes('ada', 'bea', works));
    expect(await errorOf(deletes('bea', works))).toBe('not_found');
    expect(await errorOf(deletes('ada', works))).toBe('ok');
    holds();
  });

  it('counts a My Work not converted yet, which is always there', async () => {
    await people(['ada']);
    const works = await makes('ada');
    expect(await errorOf(deletes('ada', works))).toBe('ok');
    const other = await makes('ada');
    await joins('bea', other, 'ada', 'admin');
    expect(await errorOf(leaves('ada', other))).toBe('ok');
    expect(await inSpaces('ada')).toEqual([]);
    holds();
  });

  it('counts neither an invitation nor a space only looked into', async () => {
    const made = value(await createTeam(db, actor('bea'), 'Labs', tick(), 'Labs Ltd'));
    value(await inviteMember(db, actor('bea'), made.id, 'ada@example.com', 'admin', tick()));
    sql
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .run(made.organisationId, ID('ada'));
    expect(await errorOf(deletes('ada', OWN('ada')))).toBe('last_space');
    expect(await errorOf(leaves('ada', OWN('ada')))).toBe('last_space');
    // Her last space or not, she deletes one of her organisation's she is not in.
    expect(await errorOf(deletes('ada', made.id))).toBe('ok');
    holds();
  });

  it('says to delete, not leave, their own with nobody else in it; somebody else’s goes as they leave', async () => {
    const works = await makes('ada');
    await joins('bea', works, 'ada', 'admin');
    expect(await errorOf(leaves('ada', OWN('ada')))).toBe('delete_instead');
    await joins('cy', OWN('bea'), 'bea', 'admin');
    expect(await errorOf(leaves('bea', OWN('bea')))).toBe('ok');
    expect(await inSpaces('bea')).toEqual([works]);
    expect(value(await leaves('cy', OWN('bea')))).toMatchObject({ teamDeleted: true });
    holds();
  });

  it('waits for a space its person has yet to be converted in, whoever deletes it', async () => {
    await joins('bea', OWN('ada'), 'ada', 'admin');
    sql.exec(`UPDATE own_space SET told_at = NULL WHERE person_id = 'user_ada'`);
    let asked = 0;
    const settleOwn = async () => {
      asked++;
      return false;
    };
    expect(await errorOf(deletes('bea', OWN('ada'), { settleOwn }))).toBe('own_space_not_ready');
    expect(asked).toBe(1);
    // Every service takes it now, so it can.
    const tells = async () => {
      sql.exec('UPDATE own_space SET told_at = 1');
      return true;
    };
    expect(await errorOf(deletes('bea', OWN('ada'), { settleOwn: tells }))).toBe('ok');
    holds();
    // Part way through the job, nobody is asked.
    sql.exec(`UPDATE own_space SET told_at = NULL, ready_at = NULL WHERE person_id = 'user_cy'`);
    expect(await ownSpaceReady(db, ID('cy'), settleOwn)).toBe(false);
    sql.exec(`UPDATE own_space SET ready_at = ${Date.now() + 60_000} WHERE person_id = 'user_cy'`);
    expect(await ownSpaceReady(db, ID('cy'), settleOwn)).toBe(false);
    expect(asked).toBe(1);
  });

  it('writes the choice with the ending, and answers it while it still holds', async () => {
    const works = await makes('ada');
    const spare = await makes('ada', 'Spare');
    expect(await errorOf(deletes('ada', OWN('ada'), { asked: { files: 'move', to: works } }))).toBe(
      'ok',
    );
    const end = async () => (await endingsOf(db, [OWN('ada')])).get(OWN('ada'));
    expect(await end()).toEqual({ personId: ID('ada'), choice: 'move', to: works, ticket: null });
    value(await deletes('ada', works));
    expect(await end()).toBeUndefined();
    expect(await inSpaces('ada')).toEqual([spare]);
    expect(await errorOf(deletes('bea', OWN('bea'), { asked: { files: 'move', to: spare } }))).toBe(
      'last_space',
    );
  });
});

describe('everyone else', () => {
  it('has a new, empty space of their own when they are left with none, at once and past the cap', async () => {
    await joins('bea', OWN('ada'), 'ada');
    const works = await makes('ada');
    // Bea has none but Ada's.
    await joins('cy', OWN('bea'), 'bea', 'admin');
    value(await leaves('bea', OWN('bea')));
    expect(await inSpaces('bea')).toEqual([OWN('ada')]);
    value(await deletes('ada', OWN('ada')));
    const claim = await teamsClaim(db, ID('bea'));
    expect(claim).toMatchObject([{ name: 'bea’s Space', role: 'admin', own: true }]);
    expect(claim[0]!.id).not.toBe(OWN('bea'));
    expect(await inSpaces('ada')).toEqual([works]);
    holds();
    // Taken out of it again, another.
    const first = claim[0]!.id;
    await joins('cy', first, 'bea', 'admin');
    value(await removes('cy', 'bea', first));
    const second = await inSpaces('bea');
    expect(second).toHaveLength(1);
    expect(second).not.toEqual([first]);
    holds();
  });

  it('has none made while they still have another', async () => {
    const works = await makes('ada');
    await joins('bea', works, 'ada');
    value(await removes('ada', 'bea', works));
    expect(await inSpaces('bea')).toEqual([OWN('bea')]);
    await joins('bea', works, 'ada');
    await joins('cy', OWN('bea'), 'bea', 'admin');
    value(await removes('cy', 'bea', OWN('bea')));
    expect(await inSpaces('bea')).toEqual([works]);
    const own = (await readOwnSpace(db, ID('bea')))!;
    expect(own).toMatchObject({ told_at: null });
    expect(await reservedFor(db, [own.space_id, works, 'nope'])).toEqual([ID('bea')]);
    // Files due to her make it, under the id every service knows; asked twice, once.
    for (let i = 0; i < 2; i++)
      expect(await makeOwnSpaces(db, [ID('bea'), 'guest_1', 'deleted'])).toEqual([
        { personId: ID('bea'), spaceId: own.space_id },
      ]);
    expect(await inSpaces('bea')).toEqual([own.space_id, works]);
    expect(await reservedFor(db, [own.space_id])).toEqual([]);
    holds();
  });

  it('is named when they have no name yet, once they give one', async () => {
    sql.exec(`UPDATE "user" SET name = '' WHERE id = 'user_bea'`);
    await joins('cy', OWN('bea'), 'bea', 'admin');
    value(await removes('cy', 'bea', OWN('bea')));
    expect(await teamsClaim(db, ID('bea'))).toMatchObject([{ name: 'My Space' }]);
    expect((await readOwnSpace(db, ID('bea')))!.named).toBe(0);
  });
});

/** One of everything that can take a space from somebody, or give one. */
type Act = { name: string; run: () => Promise<unknown> };

it('is not left with none by leaving the only space they have, nobody else in it', async () => {
  const works = await makes('ada');
  expect(await errorOf(deletes('ada', OWN('ada')))).toBe('ok');
  expect(await errorOf(leaves('ada', works))).toBe('last_space');
  expect(await inSpaces('ada')).toEqual([works]);
  holds();
});

it('has no My Work to share once their own is gone, and no need to while it is there', async () => {
  const shares = (who: Who) => shareMyWork(db, actor(who), true, tick());
  expect(await shares('bea')).toMatchObject({ ok: true, value: { id: OWN('bea') } });
  await makes('ada');
  expect(await errorOf(deletes('ada', OWN('ada')))).toBe('ok');
  expect(await errorOf(shares('ada'))).toBe('not_found');
});

it('is refused while nobody can count the files, or settle a space being converted', async () => {
  await makes('ada');
  expect(await errorOf(deletes('ada', OWN('ada'), { asked: withFiles.asked }))).toBe(
    'files_unavailable',
  );
  expect(await inSpaces('ada')).toContain(OWN('ada'));
});

describe('two things at once', () => {
  /** Ada and Bea run Works together; Bea and Cy are in Labs, which Cy runs; Ada has none of her own but Works and Labs. */
  async function setting() {
    await people(['dan']);
    const works = await makes('ada');
    await joins('bea', works, 'ada', 'admin');
    const labs = await makes('cy', 'Labs');
    await joins('ada', labs, 'cy');
    await joins('bea', labs, 'cy');
    value(await deletes('ada', OWN('ada')));
    value(await deletes('bea', OWN('bea')));
    const own = OWN('cy');
    await joins('ada', own, 'cy', 'admin');
    value(await leaves('ada', own));
    const waiting = value(
      await inviteMember(db, actor('cy'), own, 'ada@example.com', 'member', tick()),
    ).member.id;
    const closes = async (who: Who) => {
      await leaveAllTeams(db, ID(who), tick());
      sql.prepare('DELETE FROM "user" WHERE id = ?').run(ID(who));
    };
    const acts: Act[] = [
      { name: 'ada leaves Works', run: () => leaves('ada', works) },
      { name: 'ada leaves Labs', run: () => leaves('ada', labs) },
      { name: 'bea leaves Works', run: () => leaves('bea', works) },
      { name: 'bea leaves Labs', run: () => leaves('bea', labs) },
      { name: 'ada removes bea', run: () => removes('ada', 'bea', works) },
      { name: 'bea removes ada', run: () => removes('bea', 'ada', works) },
      { name: 'cy removes ada', run: () => removes('cy', 'ada', labs) },
      { name: 'ada deletes Works', run: () => deletes('ada', works) },
      { name: 'bea deletes Works', run: () => deletes('bea', works) },
      { name: 'cy deletes Labs', run: () => deletes('cy', labs) },
      { name: 'cy deletes their own', run: () => deletes('cy', own) },
      {
        name: 'ada makes bea a member',
        run: () => setMemberRole(db, actor('ada'), works, rowId('bea', works), 'member', tick()),
      },
      {
        name: 'bea makes ada a member',
        run: () => setMemberRole(db, actor('bea'), works, rowId('ada', works), 'member', tick()),
      },
      { name: 'ada closes', run: () => closes('ada') },
      { name: 'bea closes', run: () => closes('bea') },
      { name: 'cy closes', run: () => closes('cy') },
      { name: 'ada accepts', run: () => answerInvitation(db, actor('ada'), waiting, true, tick()) },
      {
        name: 'dan is converted',
        run: () =>
          db.batch(ownSpaceStatements(db, ID('dan'), OWN('dan'), { now: tick(), readyAt: null })),
      },
    ];
    return acts;
  }
  /** The setting made once, and every row put back as it was for the next pair: 38 migrations apiece would take minutes. */
  let kept: { acts: Act[]; back: () => void } | null = null;
  async function again() {
    if (!kept) {
      const acts = await setting();
      const tables = (
        sql
          .prepare(
            `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'`,
          )
          .all() as { name: string }[]
      ).map(({ name }) => ({ name, rows: sql.prepare(`SELECT * FROM "${name}"`).all() }));
      const mine = { db, sql };
      const back = () => {
        ({ db, sql } = mine);
        sql.exec('PRAGMA foreign_keys = OFF; BEGIN');
        for (const { name, rows } of tables) {
          sql.exec(`DELETE FROM "${name}"`);
          for (const row of rows) {
            const columns = Object.keys(row);
            sql
              .prepare(
                `INSERT INTO "${name}" ("${columns.join('", "')}") VALUES (${columns.map(() => '?').join(', ')})`,
              )
              .run(...Object.values(row));
          }
        }
        sql.exec('COMMIT; PRAGMA foreign_keys = ON');
      };
      kept = { acts, back };
    }
    kept.back();
    return kept.acts;
  }
  const names = [
    'ada leaves Works',
    'ada leaves Labs',
    'bea leaves Works',
    'bea leaves Labs',
    'ada removes bea',
    'bea removes ada',
    'cy removes ada',
    'ada deletes Works',
    'bea deletes Works',
    'cy deletes Labs',
    'cy deletes their own',
    'ada makes bea a member',
    'bea makes ada a member',
    'ada closes',
    'bea closes',
    'cy closes',
    'ada accepts',
    'dan is converted',
  ];

  it.each(names)('always leaves everyone a space, and every space an admin: %s', async (first) => {
    for (const second of names) {
      // Together, each reading before the other writes.
      const acts = await again();
      const act = (name: string) => acts.find((a) => a.name === name)!.run;
      await Promise.all([act(first)(), act(second)()]);
      holds();
      // The second whole, between the first's last look and its write.
      const run = act;
      await again();
      const seam = db as { batch: unknown };
      const batch = db.batch.bind(db);
      let landed = false;
      seam.batch = async (statements: D1PreparedStatement[]) => {
        if (!landed) {
          landed = true;
          await run(second)();
        }
        return batch(statements);
      };
      await run(first)();
      seam.batch = batch;
      holds();
    }
  });

  it('refuses one of two leaves by the same person from the only two spaces they have', async () => {
    const works = await makes('ada');
    await joins('bea', works, 'ada', 'admin');
    await joins('bea', OWN('ada'), 'ada', 'admin');
    const both = await Promise.all([leaves('ada', works), leaves('ada', OWN('ada'))]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toMatchObject({ status: 409, error: 'last_space' });
    holds();
  });

  it('says why a deletion that found something else true was refused', async () => {
    const works = await makes('ada');
    await joins('bea', works, 'ada', 'admin');
    const meanwhile = async (
      other: () => Promise<unknown>,
      asked: () => Promise<Result<unknown>>,
    ) => {
      const batch = db.batch.bind(db);
      let landed = false;
      const seam = db as { batch: unknown };
      seam.batch = async (statements: D1PreparedStatement[]) => {
        if (!landed) {
          landed = true;
          await other();
        }
        return batch(statements);
      };
      try {
        return await errorOf(asked());
      } finally {
        seam.batch = batch;
      }
    };
    expect(
      await meanwhile(
        () => removes('bea', 'ada', works),
        () => deletes('ada', works),
      ),
    ).toBe('not_found');
    await joins('ada', works, 'bea', 'admin');
    expect(
      await meanwhile(
        () => setMemberRole(db, actor('bea'), works, rowId('ada', works), 'member', tick()),
        () => deletes('ada', works),
      ),
    ).toBe('admin_only');
    value(await setMemberRole(db, actor('bea'), works, rowId('ada', works), 'admin', tick()));
    expect(
      await meanwhile(
        () => removes('bea', 'ada', works),
        () => deletes('ada', OWN('ada'), { asked: { files: 'move', to: works } }),
      ),
    ).toBe('space_invalid');
    await joins('ada', works, 'bea', 'admin');
    expect(
      await meanwhile(
        () => removes('bea', 'ada', works),
        () => deletes('ada', OWN('ada')),
      ),
    ).toBe('last_space');
    await joins('ada', works, 'bea', 'admin');
    expect(
      await meanwhile(
        async () => sql.exec('UPDATE own_space SET told_at = NULL'),
        () => deletes('ada', OWN('ada')),
      ),
    ).toBe('own_space_not_ready');
    holds();
  });
});

describe('closing an account', () => {
  it('makes whoever has been in it longest an admin, and takes only what nobody else is in', async () => {
    const works = await makes('ada');
    await joins('bea', works, 'ada');
    await joins('cy', works, 'ada');
    const alone = await makes('ada', 'Alone');
    expect(await leaveAllTeams(db, ID('ada'), tick())).toEqual([alone, OWN('ada')].sort());
    expect(await teamsClaim(db, ID('bea'))).toMatchObject([
      { id: OWN('bea') },
      { id: works, role: 'admin' },
    ]);
    expect((await teamsClaim(db, ID('cy')))[1]).toMatchObject({ role: 'member' });
    holds();
  });

  it('converts a My Work others are in before it goes on without its owner, whatever the switches say', async () => {
    await people(['ada']);
    sql
      .prepare(
        `INSERT INTO team (id, name, createdAt, updatedAt, rev) VALUES (?, 'Ada’s My Work', 1, 1, 1)`,
      )
      .run(OWN('ada'));
    for (const who of ['ada', 'bea'] as const)
      sql
        .prepare(
          `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
           VALUES (?, ?, ?, ?, ?, 'joined', 1, 1, 1)`,
        )
        .run(who, OWN('ada'), ID(who), `${who}@example.com`, who === 'ada' ? 'admin' : 'member');
    await expect(leaveAllTeams(db, ID('ada'), tick())).rejects.toSatisfy(isOwnSpaceUnsettled);
    const said: string[] = [];
    let away = true;
    const call = async (service: string, op: string) => {
      said.push(`${op} ${service}`);
      return away ? null : {};
    };
    expect(await readyToClose(db, call, ID('ada'))).toBe(false);
    away = false;
    expect(await readyToClose(db, call, ID('ada'))).toBe(true);
    expect(said.length).toBeGreaterThan(1);
    expect(await convertEverywhere(call, { personId: ID('ada'), ownSpaceId: OWN('ada') })).toBe(
      true,
    );
    expect(await leaveAllTeams(db, ID('ada'), tick())).toEqual([]);
    expect(await inSpaces('bea')).toContain(OWN('ada'));
    holds();
  });
});
