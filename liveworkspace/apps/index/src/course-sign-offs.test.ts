// Sign-offs in the Inbox (one-explorer-contracts.md "What an item pushes" and "Inbox", "Sign-offs"; Work Tracker
// 1880): a course's push carries each Sign-off waiting on its signer, and the signer alone reads it, on an item they
// reach, until the next push leaves it out. Its refusals, reach, the Trash, order, the cascade and a closed account.
import {
  COURSE_SIGN_OFFS_MAX,
  signOffKey,
  type CoursePush,
  type CourseSignOffPush,
  type InboxResponse,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { parseCourse } from './courses';
import { body, call, h, makeItem, person, useHarness, type AppCall } from './test-support';

useHarness();

const push = (itemId: string, courses: unknown) =>
  call(`/app/items/${itemId}/courses`, {
    method: 'PUT',
    auth: 'lp-key',
    headers: { 'X-Index-App': 'liveplanner' },
    body: { courses },
  });

const inbox = async (auth: string, query = '') =>
  body<InboxResponse>(await call(`/inbox${query}`, { auth }));

const signOff = (patch: Partial<CourseSignOffPush> = {}): CourseSignOffPush => ({
  questionId: 'q1',
  stepId: 's1',
  learnerId: 'user_b',
  learnerName: 'Bob',
  signerId: 'user_a',
  what: 'The laptop is set up',
  askedAt: Date.now() - 1000,
  ...patch,
});

const course = (patch: Partial<CoursePush> = {}): CoursePush => ({
  id: 'c1',
  title: 'Onboarding',
  steps: 3,
  audience: 'people',
  people: ['user_b'],
  askedAt: Date.now() - 5000,
  learners: [{ personId: 'user_b', done: 1, total: 3, startedAt: 1 }],
  signOffs: [signOff()],
  ...patch,
});

async function teamItem() {
  const ada = await person('user_a', { teams: [{ id: 'team1' }] });
  const bob = await person('user_b', { teams: [{ id: 'team1' }] });
  const item = await makeItem(ada.auth, { title: 'Handbook', teamId: 'team1' });
  return { ada, bob, item };
}

const count = () =>
  (h.db.sql.prepare('SELECT COUNT(*) AS n FROM item_course_sign_offs').get() as { n: number }).n;

describe('sign-offs in the courses push', () => {
  it('lists a waiting sign-off to its signer alone', async () => {
    const { ada, bob, item } = await teamItem();
    const askedAt = Date.now() - 1000;
    expect((await push(item.id, [course({ signOffs: [signOff({ askedAt })] })])).status).toBe(204);
    const row = {
      id: `${item.id}:c1:q1:user_b`,
      app: 'liveplanner' as const,
      itemId: item.id,
      itemTitle: 'Handbook',
      itemTeamId: 'team1',
      courseId: 'c1',
      courseTitle: 'Onboarding',
      stepId: 's1',
      questionId: 'q1',
      learnerId: 'user_b',
      learnerName: 'Bob',
      what: 'The laptop is set up',
      askedAt,
    };
    const answer = await inbox(ada.auth);
    expect(answer.signOffs).toEqual([row]);
    // Its row key is one of the Inbox's, so read and unread hold for it.
    expect(signOffKey(row)).toBe(`o:liveplanner:${item.id}:c1:q1:user_b`);
    // The learner who asked, and anyone else, has no such row.
    expect((await inbox(bob.auth)).signOffs).toEqual([]);
    const carl = await person('user_c', { teams: [{ id: 'team1' }] });
    expect((await inbox(carl.auth)).signOffs).toEqual([]);
  });

  it('drops an answered sign-off on the next push, and an empty push clears them', async () => {
    const { ada, item } = await teamItem();
    await push(item.id, [
      course({ signOffs: [signOff(), signOff({ questionId: 'q2', what: 'Fire drill' })] }),
    ]);
    expect((await inbox(ada.auth)).signOffs!.map((s) => s.questionId).sort()).toEqual(['q1', 'q2']);
    await push(item.id, [course({ signOffs: [signOff({ questionId: 'q2' })] })]);
    expect((await inbox(ada.auth)).signOffs!.map((s) => s.questionId)).toEqual(['q2']);
    await push(item.id, [course({ signOffs: undefined })]);
    expect((await inbox(ada.auth)).signOffs).toEqual([]);
    await push(item.id, [course()]);
    await push(item.id, []);
    expect(count()).toBe(0);
  });

  it('reads newest ask first, through the app filter, within the limit', async () => {
    const { ada, item } = await teamItem();
    await push(item.id, [
      course({
        signOffs: [
          signOff({ learnerId: 'user_b', askedAt: 100 }),
          signOff({ learnerId: 'user_c', learnerName: 'Cy', askedAt: 300 }),
          signOff({ learnerId: 'user_d', learnerName: 'Di', askedAt: 200 }),
        ],
      }),
    ]);
    expect((await inbox(ada.auth)).signOffs!.map((s) => s.learnerId)).toEqual([
      'user_c',
      'user_d',
      'user_b',
    ]);
    expect((await inbox(ada.auth, '?limit=1')).signOffs!.map((s) => s.learnerId)).toEqual([
      'user_c',
    ]);
    expect((await inbox(ada.auth, '?app=livediagram')).signOffs).toEqual([]);
    expect((await inbox(ada.auth, '?app=liveplanner')).signOffs).toHaveLength(3);
  });

  it('leaves out an item in the Trash, and one the signer no longer reaches', async () => {
    const { ada, item } = await teamItem();
    // A signer outside the item's team does not reach it.
    const eve = await person('user_e', { teams: [{ id: 'team9' }] });
    await push(item.id, [
      course({ signOffs: [signOff(), signOff({ questionId: 'q2', signerId: 'user_e' })] }),
    ]);
    expect((await inbox(eve.auth)).signOffs).toEqual([]);
    expect((await inbox(ada.auth)).signOffs).toHaveLength(1);
    h.db.sql.prepare('UPDATE items SET trashed_at = ? WHERE id = ?').run(Date.now(), item.id);
    expect((await inbox(ada.auth)).signOffs).toEqual([]);
  });

  it('reaches a signer of another team of the organisation on an organisation course', async () => {
    const { item } = await teamItem();
    h.appAnswer = (c: AppCall) =>
      c.url.endsWith('/api/account/index/organisation-teams')
        ? Response.json({ teams: ['team1', 'team2'] })
        : new Response(null, { status: 200 });
    const fay = await person('user_f', { teams: [{ id: 'team2' }] });
    await push(item.id, [
      course({
        audience: 'organisation',
        people: undefined,
        signOffs: [signOff({ signerId: 'user_f' })],
      }),
    ]);
    expect((await inbox(fay.auth)).signOffs!.map((s) => s.questionId)).toEqual(['q1']);
  });

  it('goes with its item', async () => {
    const { item } = await teamItem();
    await push(item.id, [course()]);
    expect(count()).toBe(1);
    h.db.sql.prepare('DELETE FROM items WHERE id = ?').run(item.id);
    expect(count()).toBe(0);
  });

  it('takes the most a course carries in one batch', async () => {
    const { ada, item } = await teamItem();
    const many = Array.from({ length: COURSE_SIGN_OFFS_MAX }, (_, i) =>
      signOff({ learnerId: `user_l${i}`, learnerName: `L${i}`, askedAt: i }),
    );
    expect((await push(item.id, [course({ signOffs: many })])).status).toBe(204);
    expect(count()).toBe(COURSE_SIGN_OFFS_MAX);
    expect((await inbox(ada.auth, '?limit=5')).signOffs).toHaveLength(5);
  });
});

describe('parseCourse, sign-offs', () => {
  const base = course();
  it.each([
    ['sign-offs that are no list', { ...base, signOffs: 'q1' }, 'course.signOffs'],
    [
      'too many sign-offs',
      { ...base, signOffs: Array.from({ length: COURSE_SIGN_OFFS_MAX + 1 }, () => signOff()) },
      'course.signOffs',
    ],
    ['no object', { ...base, signOffs: [null] }, 'course.signOffs[0]'],
    [
      'no question',
      { ...base, signOffs: [signOff({ questionId: '' })] },
      'course.signOffs[0].questionId',
    ],
    [
      'no step',
      { ...base, signOffs: [signOff({ stepId: 'x'.repeat(129) })] },
      'course.signOffs[0].stepId',
    ],
    [
      'a learner that is no id',
      { ...base, signOffs: [signOff({ learnerId: 'not an id' })] },
      'course.signOffs[0].learnerId',
    ],
    [
      'a learner signing their own',
      { ...base, signOffs: [signOff({ signerId: 'user_b' })] },
      'course.signOffs[0].signerId',
    ],
    [
      'a name that is no text',
      { ...base, signOffs: [{ ...signOff(), learnerName: 4 }] },
      'course.signOffs[0].learnerName',
    ],
    ['no what', { ...base, signOffs: [{ ...signOff(), what: null }] }, 'course.signOffs[0].what'],
    [
      'no time',
      { ...base, signOffs: [{ ...signOff(), askedAt: -1 }] },
      'course.signOffs[0].askedAt',
    ],
    [
      'the same ask twice',
      { ...base, signOffs: [signOff(), signOff({ stepId: 's2' })] },
      'course.signOffs[1].learnerId',
    ],
  ])('refuses %s', (_, value, at) => {
    expect(parseCourse(value)).toEqual({ fault: at });
  });

  it('cuts a long name and what, and leaves an empty list out', () => {
    const parsed = parseCourse({
      ...base,
      signOffs: [signOff({ learnerName: 'n'.repeat(100), what: 'w'.repeat(400) })],
    });
    expect('ok' in parsed && parsed.ok.signOffs![0]!.learnerName).toHaveLength(80);
    expect('ok' in parsed && parsed.ok.signOffs![0]!.what).toHaveLength(300);
    const none = parseCourse({ ...base, signOffs: [] });
    expect('ok' in none && 'signOffs' in none.ok).toBe(false);
  });
});

describe('a closed account, sign-offs', () => {
  it('drops every sign-off it asked or was asked', async () => {
    const { item } = await teamItem();
    await push(item.id, [
      course({
        signOffs: [
          signOff({ questionId: 'q1', learnerId: 'user_b', signerId: 'user_a' }),
          signOff({ questionId: 'q2', learnerId: 'user_a', signerId: 'user_b' }),
          signOff({ questionId: 'q3', learnerId: 'user_c', signerId: 'user_a' }),
        ],
      }),
    ]);
    const res = await call('/internal/purge-person', {
      method: 'POST',
      auth: 'merge-key',
      body: { personId: 'user_b', teamIds: [] },
    });
    expect(res.status).toBe(200);
    const left = h.db.sql.prepare('SELECT question_id FROM item_course_sign_offs').all() as {
      question_id: string;
    }[];
    expect(left.map((r) => r.question_id)).toEqual(['q3']);
  });
});
