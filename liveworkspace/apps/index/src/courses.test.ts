// Courses in the Inbox (one-explorer-contracts.md "What an item pushes" and "Inbox"): the push and its refusals, whom a
// course asks (everyone, people, the organisation through accounts), reach, passing, the Trash, the order and limit,
// and a closed account.
import {
  COURSE_LEARNERS_MAX,
  COURSE_PEOPLE_MAX,
  COURSES_PUSH_MAX,
  type CoursePush,
  type InboxResponse,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { parseCourse } from './courses';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness();

const push = (itemId: string, courses: unknown, app = 'liveplanner', key = 'lp-key') =>
  call(`/app/items/${itemId}/courses`, {
    method: 'PUT',
    auth: key,
    headers: { 'X-Index-App': app },
    body: { courses },
  });

const inbox = async (auth: string, query = '') =>
  body<InboxResponse>(await call(`/inbox${query}`, { auth }));

const course = (patch: Partial<CoursePush> = {}): CoursePush => ({
  id: 'c1',
  title: 'Onboarding',
  steps: 5,
  audience: 'everyone',
  askedBy: { id: 'user_a', name: 'Ada' },
  askedAt: Date.now(),
  learners: [],
  ...patch,
});

// Accounts' answer for a team's organisation: its teams, or a failure.
function organisation(teams: string[] | 'down') {
  h.appAnswer = (c: AppCall) => {
    if (c.url.endsWith('/api/account/index/organisation-teams')) {
      return teams === 'down' ? new Response(null, { status: 503 }) : Response.json({ teams });
    }
    return new Response(null, { status: 200 });
  };
}

async function teamItem() {
  const ada = await person('user_a', { teams: [{ id: 'team1' }] });
  const bob = await person('user_b', { teams: [{ id: 'team1' }] });
  const item = await makeItem(ada.auth, { title: 'Handbook', teamId: 'team1' });
  return { ada, bob, item };
}

const count = (table: string) =>
  (h.db.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('the courses push', () => {
  it('lists an everyone course to the item’s team, with the reader’s own progress', async () => {
    const { ada, bob, item } = await teamItem();
    const askedAt = Date.now() - 1000;
    const res = await push(item.id, [
      course({
        dueAt: 1_800_000_000_000,
        askedAt,
        learners: [{ personId: 'user_b', done: 2, total: 5, startedAt: askedAt }],
      }),
    ]);
    expect(res.status).toBe(204);
    expect((await inbox(bob.auth)).courses).toEqual([
      {
        id: `${item.id}:c1`,
        app: 'liveplanner',
        itemId: item.id,
        itemTitle: 'Handbook',
        itemTeamId: 'team1',
        courseId: 'c1',
        title: 'Onboarding',
        steps: 5,
        done: 2,
        dueAt: 1_800_000_000_000,
        askedBy: { id: 'user_a', name: 'Ada' },
        askedAt,
      },
    ]);
    // Ada is in the team too: 0 done before she starts.
    expect((await inbox(ada.auth)).courses!.map((c) => c.done)).toEqual([0]);
    // Someone outside the team is not asked.
    const carl = await person('user_c', { teams: [{ id: 'team2' }] });
    expect((await inbox(carl.auth)).courses).toEqual([]);
  });

  it('lists a people course to the people it names alone', async () => {
    const { ada, bob, item } = await teamItem();
    await push(item.id, [course({ audience: 'people', people: ['user_b'], askedBy: undefined })]);
    expect((await inbox(bob.auth)).courses!.map((c) => [c.courseId, c.askedBy])).toEqual([
      ['c1', undefined],
    ]);
    expect((await inbox(ada.auth)).courses).toEqual([]);
  });

  it('lists an organisation course to every team of the organisation, on an item they do not reach', async () => {
    const { bob, item } = await teamItem();
    organisation(['team1', 'team2']);
    await push(item.id, [course({ audience: 'organisation' })]);
    expect(h.appCalls.find((c) => c.url.endsWith('/organisation-teams'))?.body).toEqual({
      teamId: 'team1',
    });
    const carl = await person('user_c', { teams: [{ id: 'team2' }] });
    const dee = await person('user_d', { teams: [{ id: 'team3' }] });
    expect((await inbox(carl.auth)).courses!.map((c) => c.courseId)).toEqual(['c1']);
    expect((await inbox(bob.auth)).courses!.map((c) => c.courseId)).toEqual(['c1']);
    expect((await inbox(dee.auth)).courses).toEqual([]);
    // In two of its teams, listed once.
    const both = await person('user_e', { teams: [{ id: 'team1' }, { id: 'team2' }] });
    expect((await inbox(both.auth)).courses).toHaveLength(1);
  });

  it('stops asking the organisation once the item is archived, or moved to its owner’s own space', async () => {
    const { ada, bob, item } = await teamItem();
    organisation(['team1', 'team2']);
    const askedAt = Date.now();
    await push(item.id, [
      course({
        audience: 'organisation',
        learners: [{ personId: 'user_b', done: 1, total: 5, startedAt: askedAt }],
        signOffs: [
          {
            questionId: 'q1',
            stepId: 's1',
            learnerId: 'user_b',
            learnerName: 'Bob',
            signerId: 'user_c',
            what: 'The laptop is set up',
            askedAt,
          },
        ],
      }),
    ]);
    const carl = await person('user_c', { teams: [{ id: 'team2' }] });
    const asked = async (auth: string) => {
      const got = await inbox(auth);
      return [got.courses?.length ?? 0, got.signOffs?.length ?? 0];
    };
    expect(await asked(carl.auth)).toEqual([1, 1]);
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { teamId: null } });
    expect(await asked(carl.auth)).toEqual([0, 0]);
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { teamId: 'team1' } });
    expect(await asked(carl.auth)).toEqual([1, 1]);
    await call(`/items/${item.id}/archive`, { method: 'POST', auth: ada.auth });
    for (const auth of [ada.auth, bob.auth, carl.auth]) expect(await asked(auth)).toEqual([0, 0]);
  });

  it('moved to another organisation’s team, is asked of that one at once, never of the one it left', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }, { id: 'team3' }] });
    const old = await person('user_b', { teams: [{ id: 'team2' }] });
    const next = await person('user_c', { teams: [{ id: 'team4' }] });
    const item = await makeItem(ada.auth, { title: 'Handbook', teamId: 'team1' });
    organisation(['team1', 'team2']);
    await push(item.id, [
      course({ audience: 'organisation' }),
      course({ id: 'c2' }),
      course({ id: 'c3', audience: 'people', people: ['user_a'] }),
    ]);
    expect((await inbox(old.auth)).courses).toHaveLength(1);
    organisation(['team3', 'team4']);
    const moved = await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team3' },
    });
    expect(moved.status).toBe(200);
    await settle();
    expect((await inbox(old.auth)).courses).toEqual([]);
    expect((await inbox(next.auth)).courses!.map((c) => c.courseId)).toEqual(['c1']);
    const asked = h.db.sql
      .prepare('SELECT course_id AS c, member AS m FROM item_course_audience ORDER BY c, m')
      .all()
      .map((r) => `${String(r.c)} ${String(r.m)}`);
    expect(asked).toEqual(['c1 t:team3', 'c1 t:team4', 'c2 t:team3', 'c3 user_a']);
  });

  it('keeps the organisation it knew while accounts cannot say', async () => {
    const { item } = await teamItem();
    organisation(['team1', 'team2']);
    await push(item.id, [course({ audience: 'organisation' })]);
    organisation('down');
    await push(item.id, [course({ audience: 'organisation', title: 'Onboarding 2' })]);
    const carl = await person('user_c', { teams: [{ id: 'team2' }] });
    expect((await inbox(carl.auth)).courses!.map((c) => c.title)).toEqual(['Onboarding 2']);
  });

  it('asks no one by team on a personal item', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const item = await makeItem(ada.auth, { title: 'Mine' });
    organisation(['team1']);
    await push(item.id, [
      course({ audience: 'everyone' }),
      course({ id: 'c2', audience: 'organisation' }),
    ]);
    expect(count('item_course_audience')).toBe(0);
    expect(h.appCalls.some((c) => c.url.endsWith('/organisation-teams'))).toBe(false);
  });

  it('leaves out a course the reader passed, and one on an item in the Trash', async () => {
    const { bob, item } = await teamItem();
    const now = Date.now();
    await push(item.id, [
      course({
        id: 'passed',
        learners: [{ personId: 'user_b', done: 5, total: 5, startedAt: now, passedAt: now }],
      }),
      course({ id: 'open' }),
    ]);
    expect((await inbox(bob.auth)).courses!.map((c) => c.courseId)).toEqual(['open']);
    h.db.sql.prepare('UPDATE items SET trashed_at = ? WHERE id = ?').run(Date.now(), item.id);
    expect((await inbox(bob.auth)).courses).toEqual([]);
  });

  it('replaces the item’s set whole, and an empty list clears it', async () => {
    const { bob, item } = await teamItem();
    const now = Date.now();
    await push(item.id, [
      course({ id: 'old', learners: [{ personId: 'user_b', done: 1, total: 5, startedAt: now }] }),
      course({ id: 'kept' }),
    ]);
    await push(item.id, [course({ id: 'kept', title: 'Renamed' })]);
    expect((await inbox(bob.auth)).courses!.map((c) => [c.courseId, c.title])).toEqual([
      ['kept', 'Renamed'],
    ]);
    expect(count('item_course_learners')).toBe(0);
    expect((await push(item.id, [])).status).toBe(204);
    expect((await inbox(bob.auth)).courses).toEqual([]);
    expect(count('item_courses') + count('item_course_audience')).toBe(0);
  });

  it('reads newest askedAt first, through the app filter, within the limit', async () => {
    const { bob, item } = await teamItem();
    const now = Date.now();
    await push(item.id, [
      course({ id: 'a', askedAt: now - 5000 }),
      course({ id: 'b', askedAt: now }),
    ]);
    expect((await inbox(bob.auth)).courses!.map((c) => c.courseId)).toEqual(['b', 'a']);
    expect(
      (await inbox(bob.auth, '?app=liveplanner&limit=1')).courses!.map((c) => c.courseId),
    ).toEqual(['b']);
    expect((await inbox(bob.auth, '?app=livediagram')).courses).toEqual([]);
  });

  it('refuses another app’s item, an unknown item and a malformed push, naming the fault', async () => {
    const { item } = await teamItem();
    expect((await push(item.id, [course()], 'livediagram', 'ld-key')).status).toBe(403);
    expect((await push('nope', [course()])).status).toBe(404);
    const twice = await push(item.id, [course({ id: 'x' }), course({ id: 'x' })]);
    expect(twice.status).toBe(400);
    expect(await body(twice)).toEqual({ error: 'invalid_courses', fault: 'courses[1].id' });
    const noPeople = await push(item.id, [course(), course({ id: 'p', audience: 'people' })]);
    expect(await body(noPeople)).toEqual({ error: 'invalid_courses', fault: 'courses[1].people' });
    const tooMany = Array.from({ length: COURSES_PUSH_MAX + 1 }, (_, i) => course({ id: `c${i}` }));
    expect(await body(await push(item.id, tooMany))).toEqual({
      error: 'invalid_courses',
      fault: 'courses',
    });
  });

  it('takes a full push in one batch', async () => {
    const { item } = await teamItem();
    const people = Array.from({ length: COURSE_PEOPLE_MAX }, (_, i) => `user_p${i}`);
    const learners = Array.from({ length: COURSE_LEARNERS_MAX }, (_, i) => ({
      personId: `user_l${i}`,
      done: 1,
      total: 5,
      startedAt: 1,
    }));
    const full = Array.from({ length: COURSES_PUSH_MAX }, (_, i) =>
      course({ id: `c${i}`, audience: 'people', people, learners: i === 0 ? learners : [] }),
    );
    expect((await push(item.id, full)).status).toBe(204);
    expect(count('item_course_audience')).toBe(COURSES_PUSH_MAX * COURSE_PEOPLE_MAX);
    expect(count('item_course_learners')).toBe(COURSE_LEARNERS_MAX);
  });

  it('takes an archived item’s push and keeps nothing', async () => {
    const { item } = await teamItem();
    h.db.sql.prepare("UPDATE items SET scope = 'a:user_a' WHERE id = ?").run(item.id);
    expect((await push(item.id, [course()])).status).toBe(204);
    expect(count('item_courses')).toBe(0);
  });

  it('goes with its item', async () => {
    const { item } = await teamItem();
    await push(item.id, [
      course({ learners: [{ personId: 'user_b', done: 1, total: 5, startedAt: 1 }] }),
    ]);
    h.db.sql.prepare('DELETE FROM items WHERE id = ?').run(item.id);
    expect(
      count('item_courses') + count('item_course_audience') + count('item_course_learners'),
    ).toBe(0);
  });
});

describe('parseCourse', () => {
  const base = course();
  it.each([
    ['a missing id', { ...base, id: '' }, 'course.id'],
    ['a title that is no text', { ...base, title: 3 }, 'course.title'],
    ['no steps', { ...base, steps: 0 }, 'course.steps'],
    ['too many steps', { ...base, steps: 61 }, 'course.steps'],
    ['a due date that is no time', { ...base, dueAt: 'soon' }, 'course.dueAt'],
    ['an unknown audience', { ...base, audience: 'team' }, 'course.audience'],
    ['people on an everyone course', { ...base, people: ['user_b'] }, 'course.people'],
    [
      'a repeated person',
      { ...base, audience: 'people', people: ['user_b', 'user_b'] },
      'course.people',
    ],
    ['an asker with no name', { ...base, askedBy: { id: 'user_a' } }, 'course.askedBy'],
    ['no askedAt', { ...base, askedAt: undefined }, 'course.askedAt'],
    ['learners that are no list', { ...base, learners: null }, 'course.learners'],
    [
      'more done than total',
      { ...base, learners: [{ personId: 'user_b', done: 6, total: 5, startedAt: 1 }] },
      'course.learners[0].done',
    ],
    [
      'a repeated learner',
      {
        ...base,
        learners: [
          { personId: 'user_b', done: 1, total: 5, startedAt: 1 },
          { personId: 'user_b', done: 2, total: 5, startedAt: 1 },
        ],
      },
      'course.learners[1].personId',
    ],
    ['no object', null, 'course'],
  ])('refuses %s', (_, value, at) => {
    expect(parseCourse(value)).toEqual({ fault: at });
  });

  it('cuts a long title and name', () => {
    const parsed = parseCourse({
      ...base,
      title: 't'.repeat(200),
      askedBy: { id: 'user_a', name: 'n'.repeat(100) },
    });
    expect('ok' in parsed && parsed.ok.title).toHaveLength(120);
    expect('ok' in parsed && parsed.ok.askedBy!.name).toHaveLength(80);
  });
});

describe('a closed account', () => {
  it('leaves every course’s learners and people, and the courses it asked forget who', async () => {
    const { item } = await teamItem();
    await push(item.id, [
      course({
        audience: 'people',
        people: ['user_a', 'user_b'],
        askedBy: { id: 'user_b', name: 'Bob' },
        learners: [
          { personId: 'user_b', done: 1, total: 5, startedAt: 1 },
          { personId: 'user_a', done: 1, total: 5, startedAt: 1 },
        ],
      }),
    ]);
    const res = await call('/internal/purge-person', {
      method: 'POST',
      auth: 'merge-key',
      body: { personId: 'user_b', teamIds: [] },
    });
    expect(res.status).toBe(200);
    const members = h.db.sql.prepare('SELECT member FROM item_course_audience').all() as {
      member: string;
    }[];
    expect(members.map((m) => m.member)).toEqual(['user_a']);
    const learners = h.db.sql.prepare('SELECT person_id FROM item_course_learners').all() as {
      person_id: string;
    }[];
    expect(learners.map((l) => l.person_id)).toEqual(['user_a']);
    expect(h.db.sql.prepare('SELECT asked_by FROM item_courses').get()).toEqual({ asked_by: null });
  });
});
