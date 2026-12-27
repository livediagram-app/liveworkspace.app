import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});

import type { TeamPerson } from '@liveworkspace/auth-client';
import type {
  AnswerResult,
  BuilderQuestion,
  CourseResponse,
  CourseResultsResponse,
  CoursesResponse,
  LearnerQuestion,
  QuestionBody,
} from '@liveknowledge/api-schema';
import {
  answerFits,
  learnerBody,
  markAnswer,
  scoreOf,
  seededShuffle,
} from '../knowledge/course-marking';
import { __forgetReadingTeams } from '../knowledge/reading-people';
import { ACCOUNTS_ON, stubAccounts, type FakeAccounts } from '../test-accounts';
import { fakeClaude, knowledgeKit, OWNER, type Kit, type Who } from './knowledge-test-kit';
import { courseCounts } from './knowledge-course-guards';

// docs/specs/030-knowledgebase/courses.md: building is an Editor's, an agent's writes are suggestions, learning is a
// person's in person (never an agent's), Drafts are hidden from learners, marking, Passed, Results and the bounds.

let T0 = Date.UTC(2026, 11, 15, 9);
const TEAM = 'team1';
const member = (userId: string, name: string): TeamPerson => ({
  id: `m-${userId}`,
  userId,
  email: `${userId}@x.test`,
  name,
  color: null,
  role: 'member',
  status: 'joined',
});

let kit: Kit;
let fake: FakeAccounts;
const errorOf = async (res: Response) => (await res.json<{ error: string }>()).error;
const base = '/api/documents/kb/courses';

beforeEach(async () => {
  T0 += 120_000;
  vi.spyOn(Date, 'now').mockReturnValue(T0);
  __forgetReadingTeams();
  fake = stubAccounts();
  kit = await knowledgeKit(ACCOUNTS_ON);
  kit.db.sql.prepare(`UPDATE document SET team_id = ? WHERE id = 'kb'`).run(TEAM);
  // Olu edits the knowledgebase and runs the team, so their courses may be Everyone's (courses.md "Assigning").
  fake.teams.set(TEAM, [{ ...member(OWNER, 'Olu'), role: 'admin' }, member('user_p', 'Priya')]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const MC: QuestionBody = {
  style: 'multiple_choice',
  options: [
    { id: 'a', text: '£30' },
    { id: 'b', text: '£40' },
  ],
  correct: ['b'],
  multi: false,
};

/** A course with Deploys as a questions step holding one Multiple Choice, and Holidays as a read step. */
async function course(who: Who = 'editor', open = true) {
  const made = await (
    await kit.call(who, 'POST', base, { title: 'Team Policies Check' })
  ).json<CourseResponse>();
  const id = made.course.id;
  await kit.call(who, 'POST', `${base}/${id}/steps`, { tab: 'deploys' });
  const withSteps = await (
    await kit.call(who, 'POST', `${base}/${id}/steps`, { tab: 'holidays', check: 'read' })
  ).json<CourseResponse>();
  const [deploys, holidays] = withSteps.steps;
  const q = await (
    await kit.call(who, 'POST', `${base}/${id}/questions`, {
      step: deploys!.id,
      prompt: 'Most a head?',
      body: MC,
    })
  ).json<BuilderQuestion>();
  if (open) await kit.call('editor', 'PUT', `${base}/${id}`, { state: 'open' });
  return { id, deploys: deploys!, holidays: holidays!, q };
}

it('holds a page once, however often it is added', async () => {
  const { id, deploys, holidays } = await course();
  const again = await kit.call('editor', 'POST', `${base}/${id}/steps`, { tab: 'deploys' });
  expect((await again.json<CourseResponse>()).steps.map((s) => s.id)).toEqual([
    deploys.id,
    holidays.id,
  ]);
});

describe('marking', () => {
  it('marks each style, and Short Answer and Sign-off wait', () => {
    expect(markAnswer(MC, { style: 'multiple_choice', picked: ['b'] })).toBe('right');
    expect(markAnswer(MC, { style: 'multiple_choice', picked: ['a'] })).toBe('wrong');
    expect(
      markAnswer({ style: 'true_false', correct: false }, { style: 'true_false', value: false }),
    ).toBe('right');
    const order = {
      style: 'put_in_order' as const,
      items: [1, 2, 3].map((n) => ({ id: `${n}`, text: `s${n}` })),
    };
    expect(markAnswer(order, { style: 'put_in_order', order: ['1', '2', '3'] })).toBe('right');
    expect(markAnswer(order, { style: 'put_in_order', order: ['2', '1', '3'] })).toBe('wrong');
    const pairs = {
      style: 'match_pairs' as const,
      pairs: [
        { id: 'x', left: 'L', right: 'R' },
        { id: 'y', left: 'M', right: 'S' },
      ],
    };
    expect(markAnswer(pairs, { style: 'match_pairs', pairs: { x: 'x', y: 'y' } })).toBe('right');
    expect(markAnswer(pairs, { style: 'match_pairs', pairs: { x: 'y', y: 'x' } })).toBe('wrong');
    expect(
      markAnswer(
        { style: 'fill_the_gap', accepted: ['30 days'] },
        { style: 'fill_the_gap', text: '  30  DAYS ' },
      ),
    ).toBe('right');
    expect(
      markAnswer({ style: 'short_answer', model: 'm' }, { style: 'short_answer', text: 't' }),
    ).toBe('waiting');
    expect(answerFits(MC, { style: 'true_false', value: true })).toBe(false);
  });

  it('takes the key out for a learner, and shuffles the same way each time but never as given', () => {
    const order = {
      style: 'put_in_order' as const,
      items: [1, 2, 3, 4].map((n) => ({ id: `${n}`, text: `s${n}` })),
    };
    const seen = learnerBody(order, 'p:q');
    expect(seen).toEqual(learnerBody(order, 'p:q'));
    expect((seen as { items: { id: string }[] }).items.map((i) => i.id)).not.toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(learnerBody(MC, 's')).not.toHaveProperty('correct');
    expect(seededShuffle(['a', 'b'], 'z')).toEqual(['b', 'a']);
    expect(scoreOf(['right', 'wrong', 'waiting'])).toBe(50);
    expect(scoreOf(['waiting'])).toBeUndefined();
  });
});

describe('building', () => {
  it('lets an Editor build and open a course, and keeps a Draft from learners', async () => {
    const { id } = await course('editor', false);
    expect((await kit.call('viewer', 'GET', `${base}/${id}`)).status).toBe(404);
    const list = await (await kit.call('viewer', 'GET', base)).json<CoursesResponse>();
    expect(list.courses).toHaveLength(0);
    expect(list.builds).toBe(false);
    expect((await kit.call('editor', 'PUT', `${base}/${id}`, { state: 'open' })).status).toBe(200);
    expect(
      (await (await kit.call('viewer', 'GET', base)).json<CoursesResponse>()).courses,
    ).toHaveLength(1);
  });

  it('refuses building to every role but an Editor', async () => {
    for (const who of ['participant', 'viewer', 'link', 'stranger'] as const)
      expect(
        (await kit.call(who, 'POST', base, { title: 'Mine' })).status,
        who,
      ).toBeGreaterThanOrEqual(403);
  });

  it("files an agent's questions as suggestions, and only a person adds or opens them", async () => {
    const made = await (
      await kit.call('agent', 'POST', base, { title: 'From Claude' })
    ).json<CourseResponse>();
    expect(made.course.byAgent).toBe(true);
    const id = made.course.id;
    const steps = await (
      await kit.call('agent', 'POST', `${base}/${id}/steps`, { tab: 'deploys' })
    ).json<CourseResponse>();
    const q = await (
      await kit.call('agent', 'POST', `${base}/${id}/questions`, {
        step: steps.steps[0]!.id,
        prompt: 'Most?',
        body: MC,
      })
    ).json<BuilderQuestion>();
    expect(q.status).toBe('suggested');
    expect(q.author.kind).toBe('agent');
    expect(
      await errorOf(
        await kit.call('agent', 'PUT', `${base}/${id}/questions/${q.id}`, { status: 'live' }),
      ),
    ).toBe('forbidden');
    expect(await errorOf(await kit.call('agent', 'PUT', `${base}/${id}`, { state: 'open' }))).toBe(
      'forbidden',
    );
    expect(
      (await kit.call('editor', 'PUT', `${base}/${id}/questions/${q.id}`, { status: 'live' }))
        .status,
    ).toBe(200);
    expect((await kit.call('editor', 'PUT', `${base}/${id}`, { state: 'open' })).status).toBe(200);
  });

  it('lets an agent change and delete suggestions alone, never a question in the course or its page', async () => {
    const { id, deploys, holidays, q } = await course();
    await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
      question: q.id,
      answer: { style: 'multiple_choice', picked: ['b'] },
    });
    for (const [method, path, body] of [
      ['PUT', `questions/${q.id}`, { prompt: 'Least a head?' }],
      ['DELETE', `questions/${q.id}`, undefined],
      ['DELETE', `steps/${deploys.id}`, undefined],
    ] as const)
      expect(await errorOf(await kit.call('agent', method, `${base}/${id}/${path}`, body))).toBe(
        'forbidden',
      );
    const kept = await (
      await kit.call('editor', 'GET', `${base}/${id}/results`)
    ).json<CourseResultsResponse>();
    expect(kept.questions.map((k) => k.prompt)).toEqual(['Most a head?']);
    expect(kept.rows.some((r) => r.answers[q.id]?.mark === 'right')).toBe(true);
    const mine = await (
      await kit.call('agent', 'POST', `${base}/${id}/questions`, {
        step: holidays.id,
        prompt: 'And?',
        body: MC,
      })
    ).json<BuilderQuestion>();
    const path = `${base}/${id}/questions/${mine.id}`;
    expect((await kit.call('agent', 'PUT', path, { prompt: 'And then?' })).status).toBe(200);
    expect((await kit.call('agent', 'DELETE', path)).status).toBe(200);
    expect((await kit.call('agent', 'DELETE', `${base}/${id}/steps/${holidays.id}`)).status).toBe(
      200,
    );
  });

  it('refuses a question whose body does not store, and a course with no pages opening', async () => {
    const made = await (
      await kit.call('editor', 'POST', base, { title: 'Empty' })
    ).json<CourseResponse>();
    expect(
      await errorOf(
        await kit.call('editor', 'PUT', `${base}/${made.course.id}`, { state: 'open' }),
      ),
    ).toBe('no_steps');
    const { id, deploys } = await course();
    const bad = await kit.call('editor', 'POST', `${base}/${id}/questions`, {
      step: deploys.id,
      prompt: 'x',
      body: {
        style: 'multiple_choice',
        options: [{ id: 'a', text: 'only' }],
        correct: ['a'],
        multi: false,
      },
    });
    expect(await errorOf(bad)).toBe('invalid_change');
  });
});

describe('learning', () => {
  it('never lets an agent or a guest answer, whatever its role', async () => {
    const { id, q, holidays } = await course();
    for (const who of ['agent', 'agent-stored', 'participant-agent'] as const) {
      const res = await kit.call(who, 'POST', `${base}/${id}/answers`, {
        question: q.id,
        answer: { style: 'multiple_choice', picked: ['b'] },
      });
      expect(await errorOf(res), who).toBe('course_needs_person');
      expect(
        await errorOf(await kit.call(who, 'POST', `${base}/${id}/done`, { step: holidays.id })),
        who,
      ).toBe('course_needs_person');
    }
  });

  it('hides the key until the learner answers right, then marks, finishes the step and passes', async () => {
    const { id, q, holidays, deploys } = await course();
    const before = await (await kit.call('viewer', 'GET', `${base}/${id}`)).json<CourseResponse>();
    const seen = before.questions.find((x) => x.id === q.id) as LearnerQuestion;
    expect(seen.body).not.toHaveProperty('correct');
    expect(seen.mine).toBeUndefined();
    const wrong = await (
      await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
        question: q.id,
        answer: { style: 'multiple_choice', picked: ['a'] },
      })
    ).json<AnswerResult>();
    expect(wrong.question.mine?.mark).toBe('wrong');
    // Wrong, no key and no why: Try Again is a real try. The passage points back to the page.
    expect(wrong.question.mine?.key).toBeUndefined();
    expect(wrong.question).not.toHaveProperty('explanation');
    expect(wrong.step.mine?.done).toBe(false);
    const right = await (
      await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
        question: q.id,
        answer: { style: 'multiple_choice', picked: ['b'] },
      })
    ).json<AnswerResult>();
    expect(right.question.mine).toMatchObject({ mark: 'right', tries: 2 });
    expect(right.step).toMatchObject({ id: deploys.id, mine: { done: true } });
    expect(right.mine.passed).toBeUndefined();
    const read = await (
      await kit.call('viewer', 'POST', `${base}/${id}/done`, { step: holidays.id })
    ).json<{ mine: { passed?: number; done: number } }>();
    expect(read.mine.done).toBe(2);
    // Each question counts its latest try (courses.md: tries are unlimited, Results counts them): 100%, passed.
    expect(read.mine.passed).toBe(T0);
    // A higher pass mark than the score takes Passed away at the next answer.
    await kit.call('editor', 'PUT', `${base}/${id}`, { passMark: 100 });
    const wrongAgain = await (
      await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
        question: q.id,
        answer: { style: 'multiple_choice', picked: ['a'] },
      })
    ).json<AnswerResult>();
    expect(wrongAgain.mine.passed).toBeUndefined();
    expect(wrongAgain.step.mine?.done).toBe(false);
  });

  it('shows names and answers to an Editor alone, and exports them', async () => {
    const { id, q } = await course();
    await kit.call('editor', 'POST', `${base}/${id}/answers`, {
      question: q.id,
      answer: { style: 'multiple_choice', picked: ['b'] },
    });
    expect(await errorOf(await kit.call('viewer', 'GET', `${base}/${id}/results`))).toBe(
      'forbidden',
    );
    const results = await (
      await kit.call('editor', 'GET', `${base}/${id}/results`)
    ).json<CourseResultsResponse>();
    const olu = results.rows.find((r) => r.person === OWNER);
    expect(olu).toMatchObject({ name: 'Olu', assigned: true, done: 1, total: 2, score: 100 });
    expect(results.rows.find((r) => r.person === 'user_p')).toMatchObject({
      name: 'Priya',
      done: 0,
    });
    const file = new Uint8Array(
      await (await kit.call('editor', 'GET', `${base}/${id}/results?format=csv`)).arrayBuffer(),
    );
    // The byte order mark a spreadsheet reads UTF-8 by, so an accented name is not garbled.
    expect([...file.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(file);
    expect(csv.split('\n')[0]).toBe(
      'Name,Email,Assigned,Started,Passed,Score,Pages done,Deploys,Holidays',
    );
    expect(csv).toContain(`Olu,${OWNER}@x.test,yes,2026-12-15,,100,1 of 2,done,`);
  });

  it('exports emails only to someone the team’s member list already shows them to', async () => {
    const { id } = await course();
    const csvOf = async (who: Who) =>
      (await kit.call(who, 'GET', `${base}/${id}/results?format=csv`)).text();
    expect(await csvOf('editor')).toContain('Priya,user_p@x.test,');
    // An Editor by share who is not in the team sees names alone.
    fake.teams.set(TEAM, [member('user_q', 'Quinn'), member('user_p', 'Priya')]);
    __forgetReadingTeams();
    const outside = await csvOf('editor');
    expect(outside).toContain('Priya,,');
    expect(outside).not.toContain('@x.test');
  });

  it('counts for every reader, and keeps names out of the list', async () => {
    const { id } = await course();
    const list = await (await kit.call('viewer', 'GET', base)).json<CoursesResponse>();
    const one = list.courses.find((c) => c.id === id)!;
    expect(one.counts).toEqual({ assigned: 2, started: 0, passed: 0 });
    expect(JSON.stringify(list)).not.toContain('Priya');
  });
});

describe('guarding', () => {
  it('shows a guest no courses at all', async () => {
    const { id } = await course();
    for (const who of ['link', 'edit-link'] as const) {
      expect(await errorOf(await kit.call(who, 'GET', base)), who).toBe('not_found');
      expect(await errorOf(await kit.call(who, 'GET', `${base}/${id}`)), who).toBe('not_found');
    }
  });

  it("starts an Editor's course as theirs alone when they don't run the team, and keeps it so when copied", async () => {
    fake.teams.set(TEAM, [member(OWNER, 'Olu'), member('user_p', 'Priya')]);
    const made = await (
      await kit.call('editor', 'POST', base, { title: 'Mine' })
    ).json<CourseResponse>();
    expect(made.course).toMatchObject({ audience: 'people', people: [OWNER] });
    const copy = await (
      await kit.call('editor', 'POST', `${base}/${made.course.id}/duplicate`)
    ).json<CourseResponse>();
    expect(copy.course).toMatchObject({ audience: 'people', people: [OWNER] });
    const widened = await kit.call('editor', 'PUT', `${base}/${made.course.id}`, {
      audience: 'everyone',
    });
    expect(await errorOf(widened)).toBe('audience_not_allowed');
  });

  it('keeps only what an answer is, and refuses one too long', async () => {
    const { id, q } = await course();
    const padded = await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
      question: q.id,
      answer: { style: 'multiple_choice', picked: ['b'], pad: 'x'.repeat(5000) },
    });
    expect(padded.status).toBe(200);
    const results = await (
      await kit.call('editor', 'GET', `${base}/${id}/results`)
    ).json<CourseResultsResponse>();
    expect(JSON.stringify(results)).not.toContain('xxxx');
    const tooMany = await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
      question: q.id,
      answer: { style: 'multiple_choice', picked: Array.from({ length: 50 }, (_, i) => `o${i}`) },
    });
    expect(await errorOf(tooMany)).toBe('wrong_style');
  });

  it("gives a learner no account ids, and keeps a spreadsheet from running a learner's name", async () => {
    const { id } = await course();
    const learner = await (await kit.call('viewer', 'GET', `${base}/${id}`)).text();
    expect(learner).not.toContain(OWNER);
    fake.teams.set(TEAM, [
      { ...member(OWNER, 'Olu'), role: 'admin' },
      member('user_p', '=HYPERLINK("http://x")'),
    ]);
    __forgetReadingTeams();
    const csv = await (await kit.call('editor', 'GET', `${base}/${id}/results?format=csv`)).text();
    expect(csv).not.toMatch(/(^|,)=HYPERLINK/m);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
  });
});

describe('choosing people (Work Tracker 1872)', () => {
  const listOf = async (who: Who, id: string) =>
    (await (await kit.call(who, 'GET', base)).json<CoursesResponse>()).courses.find(
      (c) => c.id === id,
    )!;
  const resultsOf = async (id: string) =>
    (await (await kit.call('editor', 'GET', `${base}/${id}/results`)).json<CourseResultsResponse>())
      .rows;

  it('asks only the chosen, and keeps the answers of someone taken off', async () => {
    const { id, q } = await course();
    const chose = await kit.call('editor', 'PUT', `${base}/${id}`, {
      audience: 'people',
      people: ['user_v', 'user_v'],
    });
    expect((await chose.json<CourseResponse>()).course).toMatchObject({
      audience: 'people',
      people: ['user_v'],
      counts: { assigned: 1 },
    });
    expect((await listOf('viewer', id)).mine.assigned).toBe(true);
    const priya = await listOf('participant', id);
    expect(priya.mine.assigned).toBe(false);
    expect(priya.counts.assigned).toBe(1);
    await kit.call('viewer', 'POST', `${base}/${id}/answers`, {
      question: q.id,
      answer: { style: 'multiple_choice', picked: ['b'] },
    });
    expect((await resultsOf(id)).find((r) => r.person === 'user_v')).toMatchObject({
      assigned: true,
      score: 100,
    });

    // Taken off: no longer asked or counted, their answer kept.
    await kit.call('editor', 'PUT', `${base}/${id}`, { audience: 'people', people: ['user_p'] });
    expect((await listOf('viewer', id)).mine).toMatchObject({ assigned: false, score: 100 });
    const priyaNow = await listOf('participant', id);
    expect(priyaNow.mine.assigned).toBe(true);
    // Counted: the audience alone, so the one who left is not started, nor counted toward it.
    expect(priyaNow.counts).toEqual({ assigned: 1, started: 0, passed: 0 });
    const built = await (
      await kit.call('editor', 'GET', `${base}/${id}?as=build`)
    ).json<CourseResponse>();
    expect(built.course.counts).toEqual({ assigned: 1, started: 0, passed: 0 });
    // Listed apart, after the audience.
    expect((await resultsOf(id)).map((r) => [r.person, r.assigned])).toEqual([
      ['user_p', true],
      ['user_v', false],
    ]);
    expect((await resultsOf(id)).find((r) => r.person === 'user_v')).toMatchObject({
      assigned: false,
      score: 100,
    });

    // Put back: their progress counts again.
    await kit.call('editor', 'PUT', `${base}/${id}`, {
      audience: 'people',
      people: ['user_p', 'user_v'],
    });
    const back = await listOf('viewer', id);
    expect(back.counts).toMatchObject({ assigned: 2, started: 1 });
    expect(back.mine).toMatchObject({ assigned: true, score: 100 });
  });

  it('refuses Chosen People with nobody, or past the most', async () => {
    const { id } = await course();
    for (const people of [[], undefined, ['not an id']]) {
      expect(
        await errorOf(
          await kit.call('editor', 'PUT', `${base}/${id}`, { audience: 'people', people }),
        ),
      ).toBe('invalid_change');
    }
    const many = Array.from({ length: 201 }, (_, i) => `user_${i}`);
    expect(
      await errorOf(
        await kit.call('editor', 'PUT', `${base}/${id}`, { audience: 'people', people: many }),
      ),
    ).toBe('too_many_people');
  });

  it('names the team to whoever builds, and lets an agent choose people but not the whole team', async () => {
    const { id } = await course();
    const build = await (
      await kit.call('editor', 'GET', `${base}/${id}?as=build`)
    ).json<CourseResponse>();
    expect(build.candidates).toEqual([
      { id: OWNER, name: 'Olu' },
      { id: 'user_p', name: 'Priya' },
    ]);
    // A learner, or a builder reading as a learner, is given no one.
    expect(
      (await (await kit.call('viewer', 'GET', `${base}/${id}?as=build`)).json<CourseResponse>())
        .candidates,
    ).toBeUndefined();
    expect(
      (await (await kit.call('editor', 'GET', `${base}/${id}`)).json<CourseResponse>()).candidates,
    ).toBeUndefined();

    const agent = await kit.call('agent', 'PUT', `${base}/${id}`, {
      audience: 'people',
      people: ['user_p', 'user_v'],
    });
    expect(agent.status).toBe(200);
    // Someone chosen outside the team is named too, so a name still finds them.
    const after = await (
      await kit.call('agent', 'GET', `${base}/${id}?as=build`)
    ).json<CourseResponse>();
    expect(after.candidates?.map((c) => c.id)).toEqual([OWNER, 'user_p', 'user_v']);
    expect(
      await errorOf(await kit.call('agent', 'PUT', `${base}/${id}`, { audience: 'everyone' })),
    ).toBe('audience_not_allowed');
    expect(
      await errorOf(
        await kit.call('participant', 'PUT', `${base}/${id}`, {
          audience: 'people',
          people: ['user_p'],
        }),
      ),
    ).toBe('forbidden');
  });
});

describe('courseCounts', () => {
  const learners = [
    { person: 'a', startedAt: 1, passedAt: 2 },
    { person: 'z', startedAt: 1 },
  ];
  it('counts the audience alone, and every learner of The Organisation', () => {
    expect(courseCounts({ audience: 'people' }, ['a', 'b'], learners)).toEqual({
      assigned: 2,
      started: 1,
      passed: 1,
    });
    expect(courseCounts({ audience: 'everyone' }, ['b'], learners)).toEqual({
      assigned: 1,
      started: 0,
      passed: 0,
    });
    expect(courseCounts({ audience: 'organisation' }, ['a', 'b'], learners)).toEqual({
      assigned: 3,
      started: 2,
      passed: 1,
    });
  });
});

describe('AI marking', () => {
  it('marks a Short Answer on the knowledgebase’s key, and leaves it waiting once the learner has No AI on', async () => {
    kit = await knowledgeKit({ ...ACCOUNTS_ON, AI_KEY_SECRET: 'test-ai-key-secret' });
    kit.db.sql.prepare(`UPDATE document SET team_id = ? WHERE id = 'kb'`).run(TEAM);
    await kit.call('editor', 'PUT', '/api/documents/kb/ai/key', {
      key: 'sk-ant-test-0123456789abcdefghij-4f2a',
    });
    const claude = fakeClaude('right');
    // The model's calls go to the fake model; the accounts stand-in keeps the rest.
    const accounts = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      String(input instanceof Request ? input.url : input).includes('anthropic')
        ? claude.fetch(input, init)
        : accounts(input, init),
    );
    const { id, deploys } = await course('editor', false);
    await kit.call('editor', 'PUT', `${base}/${id}`, { aiMarking: true });
    const q = await (
      await kit.call('editor', 'POST', `${base}/${id}/questions`, {
        step: deploys.id,
        prompt: 'Why roll back first?',
        body: { style: 'short_answer', model: 'It stops the harm before the fix.' },
      })
    ).json<BuilderQuestion>();
    await kit.call('editor', 'PUT', `${base}/${id}`, { state: 'open' });
    const answer = () =>
      kit.call('viewer', 'POST', `${base}/${id}/answers`, {
        question: q.id,
        answer: { style: 'short_answer', text: 'To stop the damage quickly.' },
      });
    expect((await (await answer()).json<AnswerResult>()).question.mine?.mark).toBe('right');
    expect(claude.sent).toHaveLength(1);
    fake.aiOff.add('user_v');
    expect((await (await answer()).json<AnswerResult>()).question.mine?.mark).toBe('waiting');
    expect(claude.sent).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it('drafts nothing for an Editor with No AI on, on any key', async () => {
    kit = await knowledgeKit({ ...ACCOUNTS_ON, AI_KEY_SECRET: 'test-ai-key-secret' });
    await kit.call('editor', 'PUT', '/api/documents/kb/ai/key', {
      key: 'sk-ant-test-0123456789abcdefghij-4f2a',
    });
    const claude = fakeClaude('{"questions":[]}');
    const accounts = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      String(input instanceof Request ? input.url : input).includes('anthropic')
        ? claude.fetch(input, init)
        : accounts(input, init),
    );
    const { id, deploys } = await course('editor', false);
    fake.aiOff.add(OWNER);
    const res = await kit.call('editor', 'POST', `${base}/${id}/draft`, { step: deploys.id });
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe('ai_off');
    expect(claude.sent).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});
