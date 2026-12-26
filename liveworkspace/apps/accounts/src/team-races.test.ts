// Team writes that another request lands beside (liveworkspace/docs/specs/003-accounts/accounts.md "Teams", "Closing an
// account"): each reads the team, somebody else changes it, and only then does it write.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { teamLogoOwner } from '@liveworkspace/settings/square-logo';
import { pendingPurgeStatement } from './index-purge.ts';
import { setDomains } from './organisations/domains.ts';
import {
  answerInvitation,
  createTeam,
  inviteMember,
  joinByInviteLink,
  leaveAllTeams,
  listMembers,
  listMyTeams,
  makeInviteLink,
  removeMember,
  setMemberRole,
  type Actor,
} from './teams.ts';
import { addUser, testD1 } from './test-d1.ts';

const ADA: Actor = { id: 'user_ada', email: 'ada@example.com' };
const BEA: Actor = { id: 'user_bea', email: 'bea@example.com' };

let db: D1Database;
let sql: DatabaseSync;
let teamId: string;

beforeEach(async () => {
  ({ db, sql } = testD1());
  for (const actor of [ADA, BEA]) addUser(sql, { id: actor.id, email: actor.email! });
  const made = await createTeam(db, ADA, 'Design');
  if (!made.ok) throw new Error(made.error);
  teamId = made.value.id;
});

/** The database with `other` landing just before the first batch written through it: after every read, before the write. */
function beforeWriting(other: () => Promise<unknown>): D1Database {
  let landed = false;
  return new Proxy(db, {
    get(target, key) {
      const value = Reflect.get(target, key) as unknown;
      if (key !== 'batch') return value;
      return async (statements: D1PreparedStatement[]) => {
        if (!landed) {
          landed = true;
          await other();
        }
        return target.batch(statements);
      };
    },
  });
}

const linkToken = async () => {
  const link = await makeInviteLink(db, ADA, teamId, 's'.repeat(32), 'https://liveworkspace.app');
  if (!link.ok) throw new Error(link.error);
  return new URL(link.value.url).searchParams.get('token')!;
};
const rowOf = async (actor: Actor) =>
  (await listMembers(db, teamId)).find((m) => m.email === actor.email)!;
const events = () =>
  (sql.prepare('SELECT * FROM index_events_outbox').all() as Record<string, unknown>[]).map((row) =>
    JSON.stringify(row),
  );

describe('a role changed as its member goes', () => {
  it('changes nothing on a member removed, or an invitation declined, since the read', async () => {
    const token = await linkToken();
    await joinByInviteLink(db, BEA, token);
    const bea = await rowOf(BEA);
    const role = (other: () => Promise<unknown>, id: string) =>
      setMemberRole(beforeWriting(other), ADA, teamId, id, 'admin');
    const stored = (id: string) =>
      sql.prepare('SELECT role, status FROM team_member WHERE id = ?').get(id);
    const before = events().length;
    expect(await role(() => removeMember(db, ADA, teamId, bea.id), bea.id)).toMatchObject({
      ok: false,
      status: 404,
    });
    expect(stored(bea.id)).toEqual({ role: 'member', status: 'removed' });
    // The removal's own event alone: no role change is written to the audit log.
    expect(events().slice(before).join()).not.toContain('team_role_changed');
    const invited = await inviteMember(db, ADA, teamId, BEA.email, 'member');
    if (!invited.ok) throw new Error(invited.error);
    const { id } = invited.value.member;
    expect(await role(() => answerInvitation(db, BEA, id, false), id)).toMatchObject({
      ok: false,
      status: 404,
    });
    expect(stored(id)).toEqual({ role: 'member', status: 'declined' });
  });
});

describe('the last member leaving as somebody joins', () => {
  it('keeps the team, and its only admin in it', async () => {
    const token = await linkToken();
    const mine = await rowOf(ADA);
    const left = await removeMember(
      beforeWriting(() => joinByInviteLink(db, BEA, token)),
      ADA,
      teamId,
      mine.id,
    );
    expect(left).toMatchObject({ ok: false, status: 409, error: 'last_admin' });
    expect((await listMyTeams(db, BEA.id)).map((t) => t.id)).toEqual([teamId]);
    expect((await listMyTeams(db, ADA.id)).map((t) => t.id)).toEqual([teamId]);
  });

  it('passes the team on when it is their account closing, and never asks the index to purge it', async () => {
    const token = await linkToken();
    sql
      .prepare(
        `INSERT INTO settings (owner_id, scope, prefs, updated_at) VALUES (?, 'team-logo', '{}', 1)`,
      )
      .run(teamLogoOwner(teamId));
    const closed = await leaveAllTeams(
      beforeWriting(() => joinByInviteLink(db, BEA, token)),
      ADA.id,
      Date.now(),
      (closing) => [pendingPurgeStatement(db, ADA.id, closing)],
    );
    expect(closed).toEqual([]);
    expect(await listMyTeams(db, BEA.id)).toEqual([
      expect.objectContaining({ id: teamId, role: 'admin', memberCount: 1 }),
    ]);
    expect(sql.prepare('SELECT teamIds FROM pending_purges').get()).toEqual({ teamIds: '[]' });
    expect(
      sql
        .prepare('SELECT COUNT(*) AS n FROM settings WHERE owner_id = ?')
        .get(teamLogoOwner(teamId)),
    ).toEqual({ n: 1 });
  });

  it('still closes, and names, a team nobody joined', async () => {
    const closed = await leaveAllTeams(db, ADA.id, Date.now(), (closing) => [
      pendingPurgeStatement(db, ADA.id, closing),
    ]);
    expect(closed).toEqual([teamId]);
    expect(sql.prepare('SELECT teamIds FROM pending_purges').get()).toEqual({
      teamIds: JSON.stringify([teamId]),
    });
  });
});

describe('an invitation answered or sent as another request writes', () => {
  it('accepted while an admin withdraws it, is a member removed, and logged as one', async () => {
    const invited = await inviteMember(db, ADA, teamId, BEA.email, 'member');
    if (!invited.ok) throw new Error(invited.error);
    const id = invited.value.member.id;
    const removed = await removeMember(
      beforeWriting(() => answerInvitation(db, BEA, id, true)),
      ADA,
      teamId,
      id,
    );
    expect(removed).toMatchObject({ ok: true, value: { removed: 'member' } });
    expect(await listMyTeams(db, BEA.id)).toEqual([]);
    expect(events().some((e) => e.includes('team_member_removed'))).toBe(true);
  });

  it('withdrawn twice at once, says the second time that it is gone', async () => {
    const invited = await inviteMember(db, ADA, teamId, BEA.email, 'member');
    if (!invited.ok) throw new Error(invited.error);
    const id = invited.value.member.id;
    const second = await removeMember(
      beforeWriting(() => removeMember(db, ADA, teamId, id)),
      ADA,
      teamId,
      id,
    );
    expect(second).toMatchObject({ ok: false, status: 404 });
  });

  it('sent as they join by the link, is accepted rather than failing', async () => {
    const token = await linkToken();
    const joined = await joinByInviteLink(
      beforeWriting(() => inviteMember(db, ADA, teamId, BEA.email, 'member')),
      BEA,
      token,
    );
    expect(joined).toMatchObject({ ok: true, value: { alreadyMember: false } });
    expect((await listMyTeams(db, BEA.id)).map((t) => t.id)).toEqual([teamId]);
  });
});

describe("setting an organisation's domains", () => {
  it('asks who is asking first, and reads no further than the limit', async () => {
    const organisationId = sql.prepare('SELECT organisationId AS id FROM team').get()!.id as string;
    let read = 0;
    const endless = Array.from({ length: 5_000 }, (_, i) => `d${i}.example.com`);
    const counted = new Proxy(endless, {
      get: (target, key, receiver) => {
        if (typeof key === 'string' && /^\d+$/.test(key)) read++;
        return Reflect.get(target, key, receiver) as unknown;
      },
    });
    expect(await setDomains(db, BEA, organisationId, counted)).toMatchObject({ status: 404 });
    expect(read).toBe(0);
    expect(await setDomains(db, ADA, organisationId, counted)).toMatchObject({
      status: 400,
      error: 'too_many_domains',
    });
    expect(read).toBe(21);
  });
});
