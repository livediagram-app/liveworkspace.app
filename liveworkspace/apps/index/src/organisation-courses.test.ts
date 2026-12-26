// Whom a course asks once its item or its team has moved (one-explorer-contracts.md "What an item pushes"): a team
// joining, leaving or changing organisation, two organisations merging, and an item taken out of a team.
import type { InboxResponse } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness();

// The organisations as accounts has them now, and whether it answers.
let organisations: Record<string, string[]> = {};
let down = false;
function accounts(now: Record<string, string[]>) {
  organisations = now;
  h.appAnswer = (c: AppCall) => {
    if (!c.url.endsWith('/api/account/index/organisation-teams'))
      return new Response(null, { status: 200 });
    if (down) return new Response(null, { status: 503 });
    const of = c.body as { teamId?: string; organisationId?: string };
    const teams = of.organisationId
      ? (organisations[of.organisationId] ?? [])
      : (Object.values(organisations).find((list) => list.includes(of.teamId!)) ?? []);
    return Response.json({ teams });
  };
}

let seq = 0;
const changed = async (...changes: Record<string, string>[]) => {
  const res = await call('/internal/events', {
    method: 'POST',
    auth: 'merge-key',
    body: {
      events: changes.map((detail) => ({
        id: `organisation_changed:${(seq += 1)}`,
        type: 'organisation_changed',
        actorId: null,
        title: 'Acme',
        at: Date.now(),
        detail,
      })),
    },
  });
  expect(res.status).toBe(204);
  await settle();
};

const askedOf = (itemId: string) =>
  (
    h.db.sql
      .prepare('SELECT member FROM item_course_audience WHERE item_id = ? ORDER BY member')
      .all(itemId) as { member: string }[]
  ).map((r) => r.member);

async function handbook(teamId: string | null, audience = 'organisation') {
  const maker = await person(`user_${teamId ?? 'own'}`, {
    teams: ['t1', 't2', 't3', 't4'].map((id) => ({ id })),
  });
  const item = await makeItem(maker.auth, { title: 'Handbook', ...(teamId ? { teamId } : {}) });
  const course = {
    id: 'c1',
    title: 'Onboarding',
    steps: 5,
    audience,
    askedAt: Date.now(),
    learners: [],
    ...(audience === 'people' ? { people: ['user_z'] } : {}),
  };
  const res = await call(`/app/items/${item.id}/courses`, {
    method: 'PUT',
    auth: 'lp-key',
    headers: { 'X-Index-App': 'liveplanner' },
    body: { courses: [course] },
  });
  expect(res.status).toBe(204);
  return { ...item, auth: maker.auth };
}

describe('a team moved to another organisation', () => {
  it('has courses in both, and its own, asked of the teams each has now', async () => {
    down = false;
    accounts({ org_a: ['t1', 't2'], org_b: ['t3'] });
    const stays = await handbook('t1');
    const moves = await handbook('t2');
    const receives = await handbook('t3');
    const team = await handbook('t2', 'everyone');
    const named = await handbook('t2', 'people');
    expect(askedOf(stays.id)).toEqual(['t:t1', 't:t2']);
    accounts({ org_a: ['t1'], org_b: ['t2', 't3'] });
    const moved = [
      { teamId: 'org_b', change: 'team_added', targetTeamId: 't2' },
      { teamId: 'org_a', change: 'team_moved_out', targetTeamId: 't2' },
    ];
    await changed(...moved);
    expect(askedOf(stays.id)).toEqual(['t:t1']);
    expect(askedOf(moves.id)).toEqual(['t:t2', 't:t3']);
    expect(askedOf(receives.id)).toEqual(['t:t2', 't:t3']);
    expect(askedOf(team.id)).toEqual(['t:t2']);
    expect(askedOf(named.id)).toEqual(['user_z']);
    const reader = await person('user_r', { teams: [{ id: 't2' }] });
    const { courses } = await body<InboxResponse>(await call('/inbox', { auth: reader.auth }));
    expect(courses!.map((c) => c.itemId).sort()).toEqual([moves.id, receives.id, team.id].sort());
    // Sent again, nothing changes.
    await changed(...moved);
    expect(askedOf(moves.id)).toEqual(['t:t2', 't:t3']);
  });

  it('asks itself alone once it is in none, and every team after a merge', async () => {
    down = false;
    accounts({ org_a: ['t1', 't2'], org_b: ['t3'] });
    const stays = await handbook('t1');
    const alone = await handbook('t2');
    const other = await handbook('t3');
    accounts({ org_a: ['t1'], org_b: ['t3'] });
    await changed({ teamId: 'org_a', change: 'team_moved_out', targetTeamId: 't2' });
    expect([askedOf(stays.id), askedOf(alone.id)]).toEqual([['t:t1'], ['t:t2']]);
    accounts({ org_a: ['t1', 't3'] });
    await changed({ teamId: 'org_a', change: 'merged', from: 'B', fromId: 'org_b' });
    expect([askedOf(stays.id), askedOf(other.id)]).toEqual([
      ['t:t1', 't:t3'],
      ['t:t1', 't:t3'],
    ]);
  });

  it('changes nothing while accounts can’t say, nor for a change that moves no team', async () => {
    down = false;
    accounts({ org_a: ['t1', 't2'] });
    const item = await handbook('t1');
    down = true;
    await changed({ teamId: 'org_a', change: 'team_moved_out', targetTeamId: 't2' });
    expect(askedOf(item.id)).toEqual(['t:t1', 't:t2']);
    down = false;
    const before = h.appCalls.length;
    await changed({ teamId: 'org_a', change: 'renamed' });
    expect(h.appCalls.length).toBe(before);
  });
});

describe('an item taken out of a team', () => {
  it('has its courses asked of no team in My Work, those naming people kept', async () => {
    down = false;
    accounts({ org_a: ['t1', 't2'] });
    for (const [audience, left] of [
      ['everyone', []],
      ['organisation', []],
      ['people', ['user_z']],
    ] as const) {
      const item = await handbook('t1', audience);
      const res = await call(`/items/${item.id}`, {
        method: 'PATCH',
        auth: item.auth,
        body: { teamId: null },
      });
      expect(res.status).toBe(200);
      expect(askedOf(item.id)).toEqual(left);
    }
  });
});
