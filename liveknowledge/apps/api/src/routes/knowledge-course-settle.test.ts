import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});

import type {
  AnswerResult,
  BuilderQuestion,
  CourseResponse,
  QuestionBody,
} from '@liveknowledge/api-schema';
import { markAnswer } from '../knowledge/course-marking';
import { COURSES_PUSH_DELAY_MS } from '../knowledge/course-settle';
import { __forgetReadingTeams } from '../knowledge/reading-people';
import { ACCOUNTS_ON, stubAccounts } from '../test-accounts';
import { knowledgeKit, PAGES, type Kit, type Who } from './knowledge-test-kit';

// docs/specs/030-knowledgebase/courses.md "When a page changes": a learner never waits on a question or a page that is
// gone, and a step asked to be read again can always be finished again.

let T0 = Date.UTC(2026, 11, 20, 9);
let kit: Kit;
const base = '/api/documents/kb/courses';

beforeEach(async () => {
  T0 += 120_000;
  vi.spyOn(Date, 'now').mockReturnValue(T0);
  __forgetReadingTeams();
  stubAccounts();
  kit = await knowledgeKit(ACCOUNTS_ON);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const TRUE: QuestionBody = { style: 'true_false', correct: true };

/** An open course: two True or False questions on Deploys, one on Holidays. */
async function course() {
  const made = await (
    await kit.call('editor', 'POST', base, { title: 'Policies' })
  ).json<CourseResponse>();
  const id = made.course.id;
  await kit.call('editor', 'POST', `${base}/${id}/steps`, { tab: 'deploys' });
  const { steps } = await (
    await kit.call('editor', 'POST', `${base}/${id}/steps`, { tab: 'holidays' })
  ).json<CourseResponse>();
  const ask = async (step: string) =>
    (
      await (
        await kit.call('editor', 'POST', `${base}/${id}/questions`, {
          step,
          prompt: 'So?',
          body: TRUE,
        })
      ).json<BuilderQuestion>()
    ).id;
  const [deploys, holidays] = steps.map((s) => s.id);
  const q1 = await ask(deploys!);
  const q2 = await ask(deploys!);
  const q3 = await ask(holidays!);
  await kit.call('editor', 'PUT', `${base}/${id}`, { state: 'open' });
  return { id, deploys: deploys!, holidays: holidays!, q1, q2, q3 };
}
const answer = async (id: string, question: string, value: boolean, who: Who = 'viewer') =>
  (
    await kit.call(who, 'POST', `${base}/${id}/answers`, {
      question,
      answer: { style: 'true_false', value },
    })
  ).json<AnswerResult>();
const mine = async (id: string) =>
  (await (await kit.call('viewer', 'GET', `${base}/${id}`)).json<CourseResponse>()).course.mine;

describe('a course that changes under its learners', () => {
  it('passes a learner whose only unanswered question is deleted', async () => {
    const { id, q1, q2, q3 } = await course();
    await answer(id, q1, true);
    await answer(id, q3, true);
    expect(await mine(id)).toMatchObject({ done: 1, total: 2 });
    await kit.call('editor', 'DELETE', `${base}/${id}/questions/${q2}`);
    expect(await mine(id)).toMatchObject({ done: 2, passed: T0 });
  });

  it('passes a learner once the page they had not done is removed', async () => {
    const { id, q1, q2, holidays } = await course();
    await answer(id, q1, true);
    await answer(id, q2, true);
    expect((await mine(id)).passed).toBeUndefined();
    await kit.call('editor', 'DELETE', `${base}/${id}/steps/${holidays}`);
    expect(await mine(id)).toMatchObject({ done: 1, total: 1, passed: T0 });
  });

  it('passes a learner once that page goes to the Trash, its wrong answer out of the score', async () => {
    const { id, q1, q2, q3 } = await course();
    await answer(id, q1, true);
    await answer(id, q2, true);
    await answer(id, q3, false);
    expect(await mine(id)).toMatchObject({ score: 67 });
    await kit.call('editor', 'DELETE', '/api/documents/kb/tabs/holidays');
    expect(await mine(id)).toMatchObject({ done: 1, total: 1, score: 100, passed: T0 });
  });

  it.each([
    ['a restore', () => kit.call('editor', 'POST', '/api/documents/kb/trash/holidays/restore')],
    [
      'an Undo that lists the page',
      () =>
        kit.call('editor', 'PUT', '/api/documents/kb', {
          tabs: ['deploys', 'rollbacks', 'holidays'].map((id) => ({ id })),
        }),
    ],
    [
      'an Undo that saves the page',
      () => kit.call('editor', 'PUT', '/api/documents/kb/tabs/holidays', PAGES[2]),
    ],
  ])('tells the index when %s brings a step’s page back', async (_way, back) => {
    const { id } = await course();
    await kit.call('editor', 'DELETE', '/api/documents/kb/tabs/holidays');
    expect(await mine(id)).toMatchObject({ total: 1 });
    const owed = vi.fn();
    Object.assign(kit.db.env, { COURSES_OWED: owed });
    expect((await back()).status).toBeLessThan(300);
    expect(await mine(id)).toMatchObject({ total: 2 });
    expect(owed).toHaveBeenCalledWith(T0 + COURSES_PUSH_DELAY_MS);
  });

  it('says nothing to the index when the page brought back is in no course', async () => {
    await course();
    await kit.call('editor', 'DELETE', '/api/documents/kb/tabs/rollbacks');
    const owed = vi.fn();
    Object.assign(kit.db.env, { COURSES_OWED: owed });
    await kit.call('editor', 'POST', '/api/documents/kb/trash/rollbacks/restore');
    expect(owed).not.toHaveBeenCalled();
  });

  it('leaves a learner with something still to do as they were', async () => {
    const { id, q1, q2, holidays } = await course();
    await answer(id, q1, true);
    await answer(id, q2, false);
    await kit.call('editor', 'DELETE', `${base}/${id}/steps/${holidays}`);
    const now = await mine(id);
    expect(now).toMatchObject({ done: 0, total: 1 });
    expect(now.passed).toBeUndefined();
  });
});

describe('asked to read again', () => {
  it('finishes a step whose answers are all kept by reading it, and only then', async () => {
    const { id, deploys, q1, q2, q3 } = await course();
    for (const q of [q1, q2, q3]) await answer(id, q, true);
    expect((await mine(id)).passed).toBe(T0);
    const done = () => kit.call('viewer', 'POST', `${base}/${id}/done`, { step: deploys });
    expect((await done()).status).toBe(400);
    await kit.call('editor', 'PUT', '/api/documents/kb/pages/deploys/reading', {
      audience: 'people',
      people: ['user_v'],
    });
    expect(
      (await kit.call('editor', 'POST', '/api/documents/kb/pages/deploys/read-again')).status,
    ).toBe(200);
    expect(await mine(id)).toMatchObject({ done: 1, total: 2 });
    // Another change to the course never reads it for them.
    await kit.call('editor', 'DELETE', `${base}/${id}/questions/${q2}`);
    expect((await mine(id)).passed).toBeUndefined();
    expect((await done()).status).toBe(200);
    expect(await mine(id)).toMatchObject({ done: 2, passed: T0 });
  });
});

describe('what a course takes', () => {
  it('refuses an order that names a step twice', async () => {
    const { id, deploys } = await course();
    const res = await kit.call('editor', 'PUT', `${base}/${id}`, { steps: [deploys, deploys] });
    expect(res.status).toBe(400);
  });

  it('takes either copy of the same words in Match Pairs and Put in Order', () => {
    const pairs: QuestionBody = {
      style: 'match_pairs',
      pairs: [
        { id: 'f', left: 'France', right: 'Europe' },
        { id: 's', left: 'Spain', right: 'Europe' },
        { id: 'k', left: 'Kenya', right: 'Africa' },
      ],
    };
    const paired = (p: Record<string, string>) =>
      markAnswer(pairs, { style: 'match_pairs', pairs: p });
    expect(paired({ f: 's', s: 'f', k: 'k' })).toBe('right');
    expect(paired({ f: 'k', s: 'f', k: 's' })).toBe('wrong');
    const order: QuestionBody = {
      style: 'put_in_order',
      items: [
        { id: '1', text: 'Rinse' },
        { id: '2', text: 'Wash' },
        { id: '3', text: 'Rinse' },
      ],
    };
    const put = (ids: string[]) => markAnswer(order, { style: 'put_in_order', order: ids });
    expect(put(['3', '2', '1'])).toBe('right');
    expect(put(['1', '3', '2'])).toBe('wrong');
    expect(put(['1', '2', '1'])).toBe('wrong');
  });
});
