// What stops when a person leaves a space (teams/leaving.ts, drive-leaving.ts; liveworkspace/docs/specs/005-drive/drive.md
// "When it stops"): a Google Drive sync into their Drive has stopped before their access ends, whichever way they go; one
// that can't be confirmed keeps them in; and each space's other admins are told once they have gone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { driveLeavingStep } from './drive-leaving.ts';
import { ownSpaceStatements } from './teams/own-space.ts';
import type { Env } from './env.ts';
import { removeOrganisationAdmin } from './organisations/writes.ts';
import {
  answerInvitation,
  createTeam,
  inviteMember,
  listMembers,
  removeMember,
  shareMyWork,
  type Actor,
} from './teams.ts';
import {
  leavingSteps,
  spacesOf,
  stopBeforeLeaving,
  TURN,
  type LeavingStep,
} from './teams/leaving.ts';
import { addUser, testD1 } from './test-d1.ts';

const ADA: Actor = { id: 'user_ada', email: 'ada@example.com', name: 'Ada' };
const BEA: Actor = { id: 'user_bea', email: 'bea@example.com', name: 'Bea' };
const CY: Actor = { id: 'user_cy', email: 'cy@example.com', name: 'Cy' };

type Asked = {
  person: string;
  body: { spaces: string[]; reason: string; actorId: string; leaving: string };
};

let db: D1Database;
let sql: ReturnType<typeof testD1>['sql'];
let env: Env;
let asked: Asked[];
let mails: { to: string; subject: string }[];
// The spaces whose sync the person who is asked about connected, and how the service answers.
let theirs: Set<string>;
let answer: (spaces: string[]) => Response | Promise<Response>;

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  ({ db, sql } = testD1());
  for (const { id, email, name } of [ADA, BEA, CY]) {
    addUser(sql, { id, email: email! });
    sql.prepare('UPDATE "user" SET name = ? WHERE id = ?').run(name!, id);
  }
  asked = [];
  mails = [];
  theirs = new Set();
  answer = (spaces) =>
    Response.json({
      stopped: spaces
        .filter((space) => theirs.has(space))
        .map((space) => ({ space, folderName: 'F' })),
    });
  env = {
    AUTH_DB: db,
    BASE_URL: 'https://lw.test',
    EMAIL_FROM: 'hi@lw.test',
    ENVIRONMENT: 'production',
    DRIVE_KEY_ACCOUNTS: 'key',
    DRIVE: {
      fetch: async (url: string, init: RequestInit) => {
        expect(new Headers(init.headers).get('authorization')).toBe('Bearer key');
        const body = JSON.parse(String(init.body)) as Asked['body'];
        asked.push({ person: url.split('/').at(-2)!, body });
        return answer(body.spaces);
      },
    },
    EMAIL: { send: async (mail: { to: string; subject: string }) => void mails.push(mail) },
  } as unknown as Env;
});

afterEach(() => vi.restoreAllMocks());

const stop = () => stopBeforeLeaving(leavingSteps(env));

async function teamWith(...members: [Actor, 'admin' | 'member'][]): Promise<string> {
  const made = await createTeam(db, ADA, 'Design');
  if (!made.ok) throw new Error(made.error);
  await join(made.value.id, ...members);
  return made.value.id;
}

async function join(space: string, ...members: [Actor, 'admin' | 'member'][]) {
  for (const [who, role] of members) {
    const invited = await inviteMember(db, ADA, space, who.email, role);
    if (!invited.ok) throw new Error(invited.error);
    await answerInvitation(db, who, invited.value.member.id, true);
  }
}

const memberId = async (space: string, who: Actor) =>
  (await listMembers(db, space)).find((m) => m.userId === who.id)!.id;
const isIn = async (space: string, who: Actor) =>
  (await listMembers(db, space)).some((m) => m.userId === who.id && m.status === 'joined');

describe('a member who leaves or is removed', () => {
  it('is still in the space while its sync into their Drive stops, and out once it has', async () => {
    const team = await teamWith([BEA, 'admin'], [CY, 'member']);
    theirs.add(team);
    const during: boolean[] = [];
    const was = answer;
    answer = async (spaces) => {
      during.push(await isIn(team, BEA));
      expect(mails).toEqual([]);
      return was(spaces);
    };
    const removed = await removeMember(db, ADA, team, await memberId(team, BEA), 5, stop());
    expect(removed).toMatchObject({ ok: true });
    expect(during).toEqual([true]);
    expect(await isIn(team, BEA)).toBe(false);
    expect(asked).toEqual([
      {
        person: BEA.id,
        body: { spaces: [team], reason: 'left', actorId: ADA.id, leaving: expect.any(String) },
      },
    ]);
    // The other admins are told, once they have gone: not the member, and not the one who left.
    expect(mails).toEqual([
      expect.objectContaining({
        to: ADA.email,
        subject: 'Google Drive sync stopped in Design',
        text: expect.stringContaining('Bea left the space'),
      }),
    ]);
  });

  it('says who did it when they leave by themselves, and tells nobody when nothing of theirs stopped', async () => {
    const team = await teamWith([BEA, 'admin']);
    await removeMember(db, BEA, team, await memberId(team, BEA), 5, stop());
    expect(asked[0]!.body.actorId).toBe(BEA.id);
    expect(mails).toEqual([]);
  });

  it('stays in, with nothing changed, when it can’t be confirmed stopped, asked twice', async () => {
    const team = await teamWith([BEA, 'admin']);
    const id = await memberId(team, BEA);
    const away: (() => Response | Promise<Response>)[] = [
      () => new Response(null, { status: 503 }),
      () => Response.json({ odd: true }),
      () => {
        throw new TypeError('network');
      },
    ];
    for (const down of away) {
      asked = [];
      answer = down;
      expect(await removeMember(db, ADA, team, id, 5, stop())).toEqual({
        ok: false,
        status: 503,
        error: 'drive_unavailable',
      });
      expect(asked).toHaveLength(2);
      expect(await isIn(team, BEA)).toBe(true);
    }
    expect(mails).toEqual([]);
  });

  it('is asked of nobody who can’t go, or was never in', async () => {
    const team = await teamWith([BEA, 'member']);
    // A member removing someone, the last admin leaving, and an invitation withdrawn.
    await removeMember(db, BEA, team, await memberId(team, ADA), 5, stop());
    await removeMember(db, ADA, team, await memberId(team, ADA), 5, stop());
    const invited = await inviteMember(db, ADA, team, CY.email, 'member');
    if (!invited.ok) throw new Error(invited.error);
    const withdrawn = await removeMember(db, ADA, team, invited.value.member.id, 5, stop());
    expect(withdrawn).toMatchObject({ ok: true });
    expect(asked).toEqual([]);
  });

  it('stops it before the last member’s leaving deletes the team', async () => {
    const team = await teamWith();
    theirs.add(team);
    const left = await removeMember(db, ADA, team, await memberId(team, ADA), 5, stop());
    expect(left).toMatchObject({ ok: true, value: { teamDeleted: true } });
    expect(asked).toHaveLength(1);
    // Nobody is left to tell.
    expect(mails).toEqual([]);
  });

  it('works the same in a shared My Work, whose owner reads it as theirs', async () => {
    const shared = await shareMyWork(db, ADA, true);
    if (!shared.ok) throw new Error(shared.error);
    const space = shared.value.id;
    await join(space, [BEA, 'admin']);
    theirs.add(space);
    await removeMember(db, ADA, space, await memberId(space, BEA), 5, stop());
    expect(asked[0]!.body.spaces).toEqual([space]);
    expect(mails).toEqual([
      expect.objectContaining({ to: ADA.email, subject: 'Google Drive sync stopped in My Work' }),
    ]);
  });

  it('calls the person’s own space by its name once it is an ordinary one', async () => {
    const shared = await shareMyWork(db, ADA, true);
    if (!shared.ok) throw new Error(shared.error);
    const space = shared.value.id;
    await join(space, [BEA, 'admin']);
    await db.batch(ownSpaceStatements(db, ADA.id, space, { now: 1, readyAt: 1 }));
    theirs.add(space);
    const { name } = (await db.prepare('SELECT name FROM team WHERE id = ?').bind(space).first<{
      name: string;
    }>())!;
    expect(name).not.toContain('My Work');
    await removeMember(db, ADA, space, await memberId(space, BEA), 5, stop());
    expect(mails).toEqual([
      expect.objectContaining({ to: ADA.email, subject: `Google Drive sync stopped in ${name}` }),
    ]);
  });
});

// The service stops a sync once, and names it again to whoever asks for the same leaving (drive.md "When it stops").
describe('a stop whose answer was lost', () => {
  let stoppedBy: Map<string, string>;
  // Answers to lose before one gets through.
  let lost: number;

  beforeEach(() => {
    stoppedBy = new Map();
    lost = 0;
    answer = (spaces) => {
      const { leaving } = asked.at(-1)!.body;
      for (const space of spaces) if (theirs.delete(space)) stoppedBy.set(space, leaving);
      const stopped = spaces.filter((space) => stoppedBy.get(space) === leaving);
      if (lost-- > 0) throw new TypeError('network');
      return Response.json({ stopped: stopped.map((space) => ({ space, folderName: 'F' })) });
    };
  });

  it('is asked for again as the same leaving, so the admins are told, once', async () => {
    const team = await teamWith([BEA, 'admin']);
    theirs.add(team);
    lost = 1;
    expect(await removeMember(db, ADA, team, await memberId(team, BEA), 5, stop())).toMatchObject({
      ok: true,
    });
    expect(asked).toHaveLength(2);
    expect(mails).toHaveLength(1);
    // Back in and out again with nothing connected: another leaving, so nobody is told a second time.
    await join(team, [BEA, 'admin']);
    await removeMember(db, ADA, team, await memberId(team, BEA), 6, stop());
    expect(mails).toHaveLength(1);
  });

  it('tells them when both tries were lost and the removal is made again later', async () => {
    const team = await teamWith([BEA, 'admin']);
    theirs.add(team);
    lost = 2;
    const id = await memberId(team, BEA);
    expect(await removeMember(db, ADA, team, id, 5, stop())).toMatchObject({ ok: false });
    expect(mails).toEqual([]);
    expect(await removeMember(db, ADA, team, id, 9, stop())).toMatchObject({ ok: true });
    expect(mails).toHaveLength(1);
  });

  it('is one leaving for each way out, and says nothing of who', async () => {
    const leaving = { userId: BEA.id, spaces: ['t'], reason: 'closed', actorId: BEA.id } as const;
    await driveLeavingStep(env).stop(leaving);
    await driveLeavingStep(env).stop({ ...leaving, reason: 'left', place: 'row-1' });
    await driveLeavingStep(env).stop({ ...leaving, reason: 'left', place: 'row-2' });
    await driveLeavingStep(env).stop(leaving);
    const ids = asked.map((a) => a.body.leaving);
    expect(ids[3]).toBe(ids[0]);
    expect(new Set(ids).size).toBe(3);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('an organisation’s admin', () => {
  async function organisationWith(...admins: Actor[]) {
    sql.exec(
      "INSERT INTO organisation (id, name, createdAt, updatedAt) VALUES ('org_1', 'Acme', 1, 1)",
    );
    for (const admin of admins)
      sql
        .prepare(
          "INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES ('org_1', ?, 1)",
        )
        .run(admin.id);
  }

  it('stops in the organisation’s teams they are not in themselves, before the role goes', async () => {
    const outside = await teamWith();
    const inside = await teamWith([CY, 'admin']);
    await organisationWith(ADA, CY);
    sql.exec("UPDATE team SET organisationId = 'org_1'");
    theirs.add(outside);
    answer = async () => Response.json({ error: 'storage_unavailable' }, { status: 503 });
    const role = () => sql.prepare('SELECT 1 FROM organisation_admin WHERE userId = ?').all(CY.id);
    const remove = () => removeOrganisationAdmin(db, ADA, 'org_1', CY.id, 5, stop());
    expect(await remove()).toMatchObject({ ok: false, error: 'drive_unavailable' });
    expect(role()).toHaveLength(1);
    const first = asked[0]!.body.leaving;
    asked = [];
    answer = (spaces) => Response.json({ stopped: spaces.map((space) => ({ space })) });
    expect(await remove()).toMatchObject({ ok: true });
    expect(role()).toHaveLength(0);
    expect(asked.map((a) => a.body.spaces)).toEqual([[outside]]);
    // The same leaving, asked for again.
    expect(asked[0]!.body.leaving).toBe(first);
    expect(asked.flatMap((a) => a.body.spaces)).not.toContain(inside);
    expect(mails.map((m) => m.to)).toEqual([ADA.email]);
  });

  it('asks nothing for the last one, who can’t be removed', async () => {
    await teamWith();
    await organisationWith(ADA);
    sql.exec("UPDATE team SET organisationId = 'org_1'");
    expect(await removeOrganisationAdmin(db, ADA, 'org_1', ADA.id, 5, stop())).toMatchObject({
      ok: false,
      error: 'last_admin',
    });
    expect(asked).toEqual([]);
  });

  it('is counted, with every team joined and their own My Work, when their account closes', async () => {
    const joined = await teamWith([BEA, 'member']);
    const run = await teamWith();
    await organisationWith(BEA);
    sql.prepare("UPDATE team SET organisationId = 'org_1' WHERE id = ?").run(run);
    expect((await spacesOf(db, BEA.id)).sort()).toEqual([joined, run, 'my_user_bea'].sort());
    expect(await spacesOf(db, CY.id)).toEqual(['my_user_cy']);
  });
});

describe('the step itself', () => {
  const leaving = {
    userId: BEA.id,
    spaces: ['team_1'],
    reason: 'closed',
    actorId: BEA.id,
  } as const;

  it('has nothing to stop without the binding, the key or a Google client, and asks for no space', async () => {
    expect(await driveLeavingStep({ ...env, DRIVE: undefined }).stop(leaving)).toBeNull();
    expect(await driveLeavingStep({ ...env, DRIVE_KEY_ACCOUNTS: ' ' }).stop(leaving)).toBeNull();
    expect(asked).toEqual([]);
    answer = () => Response.json({ error: 'drive_not_configured' }, { status: 503 });
    expect(await driveLeavingStep(env).stop(leaving)).toBeNull();
    asked = [];
    expect(await stop()({ ...leaving, spaces: [] })).toMatchObject({ ok: true });
    expect(asked).toEqual([]);
  });

  it('asks for many spaces a hundred at a time, stopping at the first that fails', async () => {
    const spaces = Array.from({ length: 150 }, (_, i) => `team_${i}`);
    expect(await driveLeavingStep(env).stop({ ...leaving, spaces })).toBeNull();
    expect(asked.map((a) => a.body.spaces.length)).toEqual([100, 50]);
    asked = [];
    answer = () => new Response(null, { status: 500 });
    expect(await driveLeavingStep(env).stop({ ...leaving, spaces })).toBe('failed');
    expect(asked).toHaveLength(2);
  });

  it('names a closed account by the name it had, and a failed email fails nothing', async () => {
    const team = await teamWith([BEA, 'admin']);
    theirs.add(team);
    const after = await driveLeavingStep(env).stop({ ...leaving, spaces: [team] });
    sql.prepare('DELETE FROM team_member WHERE userId = ?').run(BEA.id);
    sql.prepare('DELETE FROM "user" WHERE id = ?').run(BEA.id);
    await (after as () => Promise<void>)();
    expect(mails).toEqual([
      expect.objectContaining({ text: expect.stringContaining('Bea closed their account') }),
    ]);
    env.EMAIL = { send: async () => Promise.reject(new Error('bounced')) } as never;
    await expect((after as () => Promise<void>)()).resolves.toBeUndefined();
  });

  it('takes another step beside it: all are asked, one failing refuses with its own word, and each is told after', async () => {
    const ran: string[] = [];
    const step = (name: string, outcome: 'failed' | null | 'told'): LeavingStep => ({
      refusal: `${name}_unavailable`,
      stop: async () => {
        ran.push(name);
        return outcome === 'told' ? async () => void ran.push(`${name} told`) : outcome;
      },
    });
    const both = await stopBeforeLeaving([step('drive', 'told'), step('keys', 'told')])(leaving);
    if (!both.ok) throw new Error(both.error);
    await both.value();
    expect(ran).toEqual(['drive', 'keys', 'drive told', 'keys told']);
    expect(await stopBeforeLeaving([step('drive', null), step('keys', 'failed')])(leaving)).toEqual(
      {
        ok: false,
        status: 503,
        error: 'keys_unavailable',
      },
    );
  });

  it('takes its turns in order, and what a close would change for nothing comes after all that can refuse it', () => {
    const turns = (reason: 'left' | 'closed') =>
      leavingSteps(env).map((step) => [step.refusal, step.turn?.(reason) ?? TURN.rest]);
    expect(Object.fromEntries(turns('closed'))).toEqual({
      files_moving: TURN.first,
      drive_unavailable: TURN.refusing,
      own_space_unavailable: TURN.late,
      ai_keys_unavailable: TURN.rest,
      billing_unavailable: TURN.rest,
    });
    expect(Object.fromEntries(turns('left'))).toMatchObject({ own_space_unavailable: TURN.first });
  });
});
