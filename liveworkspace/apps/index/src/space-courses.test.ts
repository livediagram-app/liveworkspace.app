// A space's Courses tab (`GET /space-courses`, space-courses.ts; one-explorer-contracts.md "Courses in a space"): who
// may read it (an account in the space now, never a guest, an app, the Drive mirror or the export), what a member sees
// (their own courses, with `mine`) and what an admin sees (every course, with the space's counts), an organisation's
// courses with their counts team by team, the Trash left out, the order, and accounts that cannot say.
import type { CoursePush, SpaceCourse, SpaceCourses } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import type { PersonContext } from './context';
import type { Person } from './auth';
import type { SpaceMembers } from './accounts-access';
import { handleSpaceCourses } from './space-courses';
import { BASE, body, call, h, makeItem, person, useHarness, type AppCall } from './test-support';

useHarness();

const DAY = 24 * 60 * 60 * 1000;

type Team = { id: string; name: string; members: string[] };

// Accounts' answers: who is in the asked team or organisation (by the reader), and an organisation's teams for a push.
function accounts(
  spaces: {
    teams?: Record<string, Team>;
    admins?: string[];
    organisations?: Record<string, string[]>;
    down?: boolean;
  } = {},
) {
  h.appAnswer = (c: AppCall) => {
    if (c.url.endsWith('/api/account/index/organisation-teams')) {
      const team = (c.body as { teamId: string }).teamId;
      const org = Object.values(spaces.organisations ?? {}).find((ts) => ts.includes(team));
      return Response.json({ teams: org ?? [] });
    }
    if (c.url.endsWith('/api/account/index/space-members')) {
      if (spaces.down) return new Response(null, { status: 503 });
      const { userId, teamId, organisationId } = c.body as {
        userId: string;
        teamId?: string;
        organisationId?: string;
      };
      const admin = (spaces.admins ?? []).includes(userId);
      const ids = teamId !== undefined ? [teamId] : (spaces.organisations?.[organisationId!] ?? []);
      const teams = ids.flatMap((id) => (spaces.teams?.[id] ? [spaces.teams[id]] : []));
      if (!admin && !teams.some((t) => t.members.includes(userId))) {
        return Response.json({ error: 'not_found' }, { status: 404 });
      }
      return Response.json({ admin, teams });
    }
    return new Response(null, { status: 200 });
  };
}

const push = (itemId: string, courses: CoursePush[]) =>
  call(`/app/items/${itemId}/courses`, {
    method: 'PUT',
    auth: 'lp-key',
    headers: { 'X-Index-App': 'liveplanner' },
    body: { courses },
  });

const course = (patch: Partial<CoursePush> & { id: string }): CoursePush => ({
  title: patch.id,
  steps: 5,
  audience: 'everyone',
  askedAt: Date.now() - DAY,
  learners: [],
  ...patch,
});

const read = (auth: string, query: string) => call(`/space-courses?${query}`, { auth });
const courses = async (auth: string, query: string) => {
  const res = await read(auth, query);
  expect(res.status).toBe(200);
  return body<SpaceCourses>(res);
};
const ids = (got: SpaceCourses) => got.courses.map((c) => c.course);
const byId = (got: SpaceCourses, id: string) => got.courses.find((c) => c.course === id)!;
const memberCalls = () => h.appCalls.filter((c) => c.url.endsWith('/space-members'));

const TEAM: Team = { id: 'team1', name: 'Platform', members: ['user_a', 'user_b', 'user_c'] };

// A team of three (Ada runs it), a knowledgebase in it, and its courses:
//   c1 everyone, due in a week: Bob started, Cam passed, and Xan (not in the team) started.
//   c2 people (Bob and Xan): Xan started.
//   c3 people (Cam alone).
//   c4 everyone, due yesterday: Bob started.
//   c5 everyone, no due date: Bob passed.
async function team() {
  accounts({ teams: { team1: TEAM }, admins: ['user_a'] });
  const ada = await person('user_a', { teams: [{ id: 'team1', role: 'admin' }] });
  const bob = await person('user_b', { teams: [{ id: 'team1' }] });
  const cam = await person('user_c', { teams: [{ id: 'team1' }] });
  const item = await makeItem(ada.auth, { title: 'Handbook', teamId: 'team1' });
  const now = Date.now();
  const res = await push(item.id, [
    course({
      id: 'c1',
      title: 'Onboarding',
      description: 'The first week',
      dueAt: now + 7 * DAY,
      learners: [
        { personId: 'user_b', done: 2, total: 5, startedAt: now - DAY },
        { personId: 'user_c', done: 5, total: 5, startedAt: now - DAY, passedAt: now - 1000 },
        { personId: 'user_x', done: 1, total: 5, startedAt: now - DAY },
      ],
    }),
    course({
      id: 'c2',
      title: 'Security',
      audience: 'people',
      people: ['user_b', 'user_x'],
      learners: [{ personId: 'user_x', done: 1, total: 5, startedAt: now - DAY }],
    }),
    course({ id: 'c3', title: 'Leading', audience: 'people', people: ['user_c'] }),
    course({
      id: 'c4',
      title: 'Expenses',
      dueAt: now - DAY,
      learners: [{ personId: 'user_b', done: 1, total: 5, startedAt: now - 2 * DAY }],
    }),
    course({
      id: 'c5',
      title: 'Archive',
      learners: [
        { personId: 'user_b', done: 5, total: 5, startedAt: now - 2 * DAY, passedAt: now - DAY },
      ],
    }),
  ]);
  expect(res.status).toBe(204);
  return { ada, bob, cam, item, now };
}

describe('who may read a space’s courses', () => {
  it('answers 404 to someone not in the team now', async () => {
    await team();
    const xan = await person('user_x');
    const res = await read(xan.auth, 'team=team1');
    expect(res.status).toBe(404);
    expect(memberCalls().map((c) => c.body)).toEqual([{ userId: 'user_x', teamId: 'team1' }]);
    expect(memberCalls()[0]!.headers.get('authorization')).toBe('Bearer merge-key');
  });

  it('answers 404 when accounts names no team', async () => {
    h.appAnswer = (c) =>
      c.url.endsWith('/space-members')
        ? Response.json({ admin: true, teams: [] })
        : new Response(null, { status: 200 });
    const ada = await person('user_a');
    expect((await read(ada.auth, 'team=team1')).status).toBe(404);
  });

  it('refuses a guest and an app acting for a person without asking accounts', async () => {
    await team();
    h.appCalls = [];
    const guest = await person('guest_g1', { guest: true });
    expect((await read(guest.auth, 'team=team1')).status).toBe(404);
    const app = await call('/space-courses?team=team1', {
      auth: 'lp-key',
      headers: { 'X-Index-App': 'liveplanner', 'X-Index-Person': 'user_b' },
    });
    expect(app.status).toBe(404);
    expect(memberCalls()).toEqual([]);
  });

  it('refuses the Drive mirror and the export acting for a person', async () => {
    const asked: unknown[] = [];
    const members: SpaceMembers = async (...args) => {
      asked.push(args);
      return { admin: true, teams: [TEAM] };
    };
    const as = (who: Partial<Person>) => {
      const request = new Request(`${BASE}/space-courses?team=team1`);
      return handleSpaceCourses(
        {
          request,
          env: h.db.env,
          url: new URL(request.url),
          segments: ['space-courses'],
          person: { id: 'user_b', kind: 'account', teams: [], ...who },
        } as unknown as PersonContext,
        members,
      );
    };
    expect((await as({ drive: true })).status).toBe(404);
    expect((await as({ export: true })).status).toBe(404);
    expect((await as({ app: 'liveplanner' })).status).toBe(404);
    expect(asked).toEqual([]);
    // The same reader on their own is answered.
    expect((await as({})).status).toBe(200);
  });

  it('answers 401 to nobody, 404 to another method or path, and 400 to a malformed space', async () => {
    const ada = await person('user_a');
    expect((await call('/space-courses?team=team1')).status).toBe(401);
    expect(
      (await call('/space-courses?team=team1', { method: 'POST', auth: ada.auth })).status,
    ).toBe(404);
    expect((await call('/space-courses/more?team=team1', { auth: ada.auth })).status).toBe(404);
    const none = await read(ada.auth, '');
    expect(none.status).toBe(400);
    expect(await body(none)).toEqual({ error: 'invalid_team' });
    const org = await read(ada.auth, 'organisation=not%20one');
    expect(org.status).toBe(400);
    expect(await body(org)).toEqual({ error: 'invalid_organisation' });
    expect(memberCalls()).toEqual([]);
  });

  it('answers 503 space_courses_unavailable when accounts cannot say', async () => {
    await team();
    accounts({ down: true });
    const bob = await person('user_b');
    const res = await read(bob.auth, 'team=team1');
    expect(res.status).toBe(503);
    expect(await body(res)).toEqual({ error: 'space_courses_unavailable' });
    // Nor without the key to ask with.
    const keyless = await call('/space-courses?team=team1', {
      auth: bob.auth,
      env: { ...h.db.env, MERGE_KEY: undefined },
    });
    expect(keyless.status).toBe(503);
    // Nor when accounts cannot be reached at all.
    h.appAnswer = () => {
      throw new Error('offline');
    };
    expect((await read(bob.auth, 'team=team1')).status).toBe(503);
  });
});

describe('a team’s courses', () => {
  it('shows a member only their own courses, with where they are and no counts', async () => {
    const { bob, item, now } = await team();
    const got = await courses(bob.auth, 'team=team1');
    expect(got.admin).toBe(false);
    expect(got.name).toBe('Platform');
    // Not c3, which names Cam alone.
    expect(ids(got)).toEqual(['c4', 'c1', 'c2', 'c5']);
    expect(byId(got, 'c1')).toEqual({
      item: { id: item.id, title: 'Handbook', app: 'liveplanner' },
      course: 'c1',
      title: 'Onboarding',
      description: 'The first week',
      steps: 5,
      dueAt: now + 7 * DAY,
      audience: 'everyone',
      mine: { done: 2, total: 5, startedAt: now - DAY },
    } satisfies SpaceCourse);
    // Named, not started: nothing done of its pages.
    expect(byId(got, 'c2')).toEqual({
      item: { id: item.id, title: 'Handbook', app: 'liveplanner' },
      course: 'c2',
      title: 'Security',
      steps: 5,
      audience: 'people',
      mine: { done: 0, total: 5 },
    });
    expect(byId(got, 'c5').mine).toEqual({
      done: 5,
      total: 5,
      startedAt: now - 2 * DAY,
      passedAt: now - DAY,
    });
    for (const c of got.courses) {
      expect(c.counts).toBeUndefined();
      expect(c.people).toBeUndefined();
      expect(c.teams).toBeUndefined();
    }
  });

  it('shows an admin every course with the team’s counts and how many a people course names', async () => {
    const { ada } = await team();
    const got = await courses(ada.auth, 'team=team1');
    expect(got.admin).toBe(true);
    // Hers not passed first by due date then title, then the people courses that are not hers.
    expect(ids(got)).toEqual(['c4', 'c1', 'c5', 'c3', 'c2']);
    // Bob and Cam started, Cam passed; Xan is not in the team and isn't counted.
    expect(byId(got, 'c1').counts).toEqual({
      assigned: 3,
      passed: 1,
      inProgress: 1,
      overdue: 0,
      notStarted: 1,
    });
    // Its due date gone: everyone not passed is overdue, started or not.
    expect(byId(got, 'c4').counts).toEqual({
      assigned: 3,
      passed: 0,
      inProgress: 0,
      overdue: 3,
      notStarted: 0,
    });
    expect(byId(got, 'c5').counts).toEqual({
      assigned: 3,
      passed: 1,
      inProgress: 0,
      overdue: 0,
      notStarted: 2,
    });
    // A people course counts the people it names: Xan, named, started.
    expect(byId(got, 'c2')).toMatchObject({
      people: 2,
      counts: { assigned: 2, passed: 0, inProgress: 1, overdue: 0, notStarted: 1 },
    });
    expect(byId(got, 'c2').mine).toBeUndefined();
    expect(byId(got, 'c3')).toMatchObject({
      people: 1,
      counts: { assigned: 1, passed: 0, inProgress: 0, overdue: 0, notStarted: 1 },
    });
    // Ada's own: every course for Everyone is hers.
    expect(byId(got, 'c1').mine).toEqual({ done: 0, total: 5 });
    expect(got.courses.every((c) => c.teams === undefined)).toBe(true);
  });

  it('leaves out a knowledgebase in the Trash, and another team’s', async () => {
    const { bob, ada, item } = await team();
    const other = await makeItem((await person('user_o', { teams: [{ id: 'team9' }] })).auth, {
      title: 'Elsewhere',
      teamId: 'team9',
    });
    expect((await push(other.id, [course({ id: 'o1' })])).status).toBe(204);
    expect(ids(await courses(bob.auth, 'team=team1'))).not.toContain('o1');
    h.db.sql.prepare('UPDATE items SET trashed_at = ? WHERE id = ?').run(Date.now(), item.id);
    expect((await courses(bob.auth, 'team=team1')).courses).toEqual([]);
    expect((await courses(ada.auth, 'team=team1')).courses).toEqual([]);
  });

  it('sorts by title where the due dates match', async () => {
    accounts({ teams: { team1: TEAM } });
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const item = await makeItem(ada.auth, { title: 'Handbook', teamId: 'team1' });
    const due = Date.now() + DAY;
    await push(item.id, [
      course({ id: 'z', title: 'Zebra', dueAt: due }),
      course({ id: 'a', title: 'Apple', dueAt: due }),
      course({ id: 'm', title: 'Mango' }),
      course({ id: 'b', title: 'Banana' }),
    ]);
    expect(ids(await courses(ada.auth, 'team=team1'))).toEqual(['a', 'z', 'b', 'm']);
  });
});

describe('an organisation’s courses', () => {
  // Two teams of one organisation, each with a knowledgebase: o1 (team1) and o2 (team2) ask The Organisation, e1 its
  // team alone. Bob passed o1, Cam started it.
  async function organisation() {
    const teams = {
      team1: { id: 'team1', name: 'Platform', members: ['user_a', 'user_b'] },
      team2: { id: 'team2', name: 'Sales', members: ['user_c', 'user_d'] },
    };
    accounts({ teams, admins: ['user_z'], organisations: { org1: ['team1', 'team2'] } });
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const cam = await person('user_c', { teams: [{ id: 'team2' }] });
    const bob = await person('user_b', { teams: [{ id: 'team1' }] });
    const zed = await person('user_z');
    const k1 = await makeItem(ada.auth, { title: 'Platform KB', teamId: 'team1' });
    const k2 = await makeItem(cam.auth, { title: 'Sales KB', teamId: 'team2' });
    const now = Date.now();
    expect(
      (
        await push(k1.id, [
          course({
            id: 'o1',
            title: 'Code of Conduct',
            audience: 'organisation',
            learners: [
              { personId: 'user_b', done: 5, total: 5, startedAt: now - DAY, passedAt: now - 1 },
              { personId: 'user_c', done: 2, total: 5, startedAt: now - DAY },
            ],
          }),
          course({ id: 'e1', title: 'Platform Only' }),
        ])
      ).status,
    ).toBe(204);
    expect(
      (await push(k2.id, [course({ id: 'o2', title: 'Data Care', audience: 'organisation' })]))
        .status,
    ).toBe(204);
    return { ada, bob, cam, zed, k1, k2, now };
  }

  it('lists only the courses asked of The Organisation, with a member’s own place in each', async () => {
    const { bob, now } = await organisation();
    const got = await courses(bob.auth, 'organisation=org1');
    expect(got).toMatchObject({ admin: false, name: '' });
    expect(ids(got)).toEqual(['o2', 'o1']);
    expect(byId(got, 'o1').mine).toEqual({
      done: 5,
      total: 5,
      startedAt: now - DAY,
      passedAt: now - 1,
    });
    expect(byId(got, 'o2').mine).toEqual({ done: 0, total: 5 });
    expect(got.courses.every((c) => c.counts === undefined && c.teams === undefined)).toBe(true);
    expect(memberCalls().at(-1)!.body).toEqual({ userId: 'user_b', organisationId: 'org1' });
  });

  it('shows its admin the counts across the organisation and team by team', async () => {
    const { zed } = await organisation();
    const got = await courses(zed.auth, 'organisation=org1');
    expect(got.admin).toBe(true);
    // Zed is in none of its teams: nothing is his own.
    expect(got.courses.every((c) => c.mine === undefined)).toBe(true);
    expect(ids(got)).toEqual(['o1', 'o2']);
    expect(byId(got, 'o1').counts).toEqual({
      assigned: 4,
      passed: 1,
      inProgress: 1,
      overdue: 0,
      notStarted: 2,
    });
    expect(byId(got, 'o1').teams).toEqual([
      {
        id: 'team1',
        name: 'Platform',
        assigned: 2,
        passed: 1,
        inProgress: 0,
        overdue: 0,
        notStarted: 1,
      },
      {
        id: 'team2',
        name: 'Sales',
        assigned: 2,
        passed: 0,
        inProgress: 1,
        overdue: 0,
        notStarted: 1,
      },
    ]);
    expect(byId(got, 'o2').teams).toEqual([
      {
        id: 'team1',
        name: 'Platform',
        assigned: 2,
        passed: 0,
        inProgress: 0,
        overdue: 0,
        notStarted: 2,
      },
      {
        id: 'team2',
        name: 'Sales',
        assigned: 2,
        passed: 0,
        inProgress: 0,
        overdue: 0,
        notStarted: 2,
      },
    ]);
  });

  it('answers 404 to someone in none of its teams who does not run it', async () => {
    await organisation();
    const xan = await person('user_x');
    expect((await read(xan.auth, 'organisation=org1')).status).toBe(404);
  });
});

describe('the courses in someone’s own space', () => {
  const OWN = 'my_user_a';
  const converted = (members: string[], admins = ['user_a']) => {
    accounts({ teams: { [OWN]: { id: OWN, name: 'Ada’s Space', members } }, admins });
    h.db.sql
      .prepare('INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?, ?, 1)')
      .run('user_a', OWN);
    return person('user_a', { teams: [{ id: OWN, role: 'admin', own: true }] });
  };
  const learner = (personId: string) => ({ personId, done: 1, total: 5, startedAt: 1 });
  const holds = async (auth: string) => {
    const item = await makeItem(auth, { title: 'Handbook' });
    const learners = ['user_a', 'user_b'].map(learner);
    expect((await push(item.id, [course({ id: 'c1', learners })])).status).toBe(204);
    return h.db.sql.prepare('SELECT scope FROM items WHERE id = ?').get(item.id);
  };

  it('are found before it is converted, with them alone in it', async () => {
    accounts();
    const ada = await person('user_a');
    expect(await holds(ada.auth)).toEqual({ scope: 'p:user_a' });
    const got = await courses(ada.auth, 'own=1');
    expect(got).toMatchObject({ admin: true, name: '' });
    expect(byId(got, 'c1').counts).toMatchObject({ assigned: 1, inProgress: 1 });
  });

  it('are found once it is, counting everyone in it', async () => {
    const ada = await converted(['user_a', 'user_b', 'user_c']);
    expect(await holds(ada.auth)).toEqual({ scope: `t:${OWN}` });
    const got = await courses(ada.auth, 'own=1');
    expect(ids(got)).toEqual(['c1']);
    expect(byId(got, 'c1').counts).toMatchObject({ assigned: 3, inProgress: 2, notStarted: 1 });
  });

  it('are nobody’s who is out of it by now, and wait for an accounts that can’t say', async () => {
    const ada = await converted(['user_a', 'user_b']);
    await holds(ada.auth);
    accounts({ teams: { [OWN]: { id: OWN, name: 'x', members: ['user_b'] } } });
    expect(ids(await courses(ada.auth, 'own=1'))).toEqual([]);
    accounts({ down: true });
    expect((await read(ada.auth, 'own=1')).status).toBe(503);
  });
});
