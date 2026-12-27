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
  LearnerQuestion,
} from '@liveknowledge/api-schema';
import { SIGN_OFF_NOTE_MAX } from '@liveknowledge/api-schema';
import { getDocument } from '../db';
import { askOf } from '../knowledge/course-sign-offs';
import { coursePushes } from '../knowledge/course-push';
import { __forgetReadingTeams } from '../knowledge/reading-people';
import { ACCOUNTS_ON, profileOf, stubAccounts, type FakeAccounts } from '../test-accounts';
import { knowledgeKit, OWNER, type Kit, type Who } from './knowledge-test-kit';

// docs/specs/030-knowledgebase/courses.md "Sign-off" (Work Tracker 1880): the learner asks; the named signer, and
// only they, in person, sees who is waiting on the step and signs off or declines with a note; the learner sees it
// land and can ask again; the step is done only once signed off; the push carries each waiting ask to the signer's
// Inbox.

let T0 = Date.UTC(2026, 11, 16, 9);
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
  fake.teams.set(TEAM, [{ ...member(OWNER, 'Olu'), role: 'admin' }, member('user_p', 'Priya')]);
  fake.profiles.set('user_v', profileOf('user_v', 'Vic', '#0ea5e9'));
  fake.profiles.set('user_p', profileOf('user_p', 'Priya', null));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

/** An open course whose Deploys page holds one Sign-off Priya (a Participant) signs, and Holidays to read. */
async function signOffCourse(signer = 'user_p') {
  const made = await (
    await kit.call('editor', 'POST', base, { title: 'Laptop Setup' })
  ).json<CourseResponse>();
  const id = made.course.id;
  await kit.call('editor', 'POST', `${base}/${id}/steps`, { tab: 'deploys' });
  const withSteps = await (
    await kit.call('editor', 'POST', `${base}/${id}/steps`, { tab: 'holidays', check: 'read' })
  ).json<CourseResponse>();
  const [deploys, holidays] = withSteps.steps;
  const q = await (
    await kit.call('editor', 'POST', `${base}/${id}/questions`, {
      step: deploys!.id,
      prompt: 'Set up your laptop',
      body: { style: 'sign_off', signer, signerName: 'Priya', what: 'The laptop is set up' },
    })
  ).json<BuilderQuestion>();
  await kit.call('editor', 'PUT', `${base}/${id}`, { state: 'open' });
  return { id, deploys: deploys!, holidays: holidays!, q };
}

const ask = (who: Who, id: string, question: string) =>
  kit.call(who, 'POST', `${base}/${id}/answers`, {
    question,
    answer: { style: 'sign_off', request: true },
  });

const seen = async (who: Who, id: string, question: string) =>
  (await (await kit.call(who, 'GET', `${base}/${id}`)).json<CourseResponse>()).questions.find(
    (x) => x.id === question,
  ) as LearnerQuestion;

const mark = (who: Who, id: string, body: Record<string, unknown>) =>
  kit.call(who, 'PUT', `${base}/${id}/marks`, body);

describe('a Sign-off', () => {
  it('waits on its signer, who alone sees who is waiting, by name and never by account id', async () => {
    const { id, q, deploys } = await signOffCourse();
    const asked = await (await ask('viewer', id, q.id)).json<AnswerResult>();
    expect(asked.question.mine?.mark).toBe('waiting');
    // A Sign-off still waiting holds its page open: no course passes on an ask nobody signed.
    expect(asked.step).toMatchObject({ id: deploys.id, mine: { done: false } });
    // The learner sees their own state alone.
    expect(await seen('viewer', id, q.id)).not.toHaveProperty('waiting');
    // An Editor who is not the signer sees no one waiting either.
    expect(await seen('editor', id, q.id)).not.toHaveProperty('waiting');
    const signer = await seen('participant', id, q.id);
    expect(signer.waiting).toEqual([
      { ask: await askOf(q.id, 'user_v'), name: 'Vic', color: '#0ea5e9', at: T0 },
    ]);
    expect(JSON.stringify(signer.waiting)).not.toContain('user_v');
  });

  it('shows its signer an empty list while nobody is waiting', async () => {
    const { id, q } = await signOffCourse();
    expect((await seen('participant', id, q.id)).waiting).toEqual([]);
  });

  it('is signed off or declined by the named signer alone, in person', async () => {
    const { id, q } = await signOffCourse();
    await ask('viewer', id, q.id);
    const key = await askOf(q.id, 'user_v');
    // An Editor and the learner themselves are not the signer; a token is no person; a stranger has no way in.
    for (const who of ['editor', 'viewer'] as const)
      expect(
        await errorOf(await mark(who, id, { question: q.id, ask: key, mark: 'right' })),
        who,
      ).toBe('not_signer');
    expect(
      await errorOf(
        await mark('participant-agent', id, { question: q.id, ask: key, mark: 'right' }),
      ),
    ).toBe('course_needs_person');
    // A guest through a link sees no courses at all.
    expect(await errorOf(await mark('link', id, { question: q.id, ask: key, mark: 'right' }))).toBe(
      'not_found',
    );
    expect((await mark('stranger', id, { question: q.id, ask: key, mark: 'right' })).ok).toBe(
      false,
    );
    // Still waiting after every refusal.
    expect((await seen('viewer', id, q.id)).mine?.mark).toBe('waiting');
    expect(
      (await mark('participant', id, { question: q.id, ask: key, mark: 'right' })).status,
    ).toBe(200);
    const signed = await seen('viewer', id, q.id);
    expect(signed.mine?.mark).toBe('right');
    // Signed off, it still names its signer to a learner by name alone.
    expect(signed.body).toMatchObject({ signerName: 'Priya' });
    expect(JSON.stringify(signed)).not.toContain('user_p');
  });

  it('declines with a note the learner reads, who asks again; then signing off finishes the page and passes', async () => {
    const { id, q, deploys, holidays } = await signOffCourse();
    await ask('viewer', id, q.id);
    await kit.call('viewer', 'POST', `${base}/${id}/done`, { step: holidays.id });
    const key = await askOf(q.id, 'user_v');
    const tooLong = 'x'.repeat(SIGN_OFF_NOTE_MAX + 1);
    expect(
      await errorOf(
        await mark('participant', id, { question: q.id, ask: key, mark: 'wrong', note: tooLong }),
      ),
    ).toBe('invalid_change');
    expect(
      (
        await mark('participant', id, {
          question: q.id,
          ask: key,
          mark: 'wrong',
          note: '  The VPN is not set up yet.  ',
        })
      ).status,
    ).toBe(200);
    const declined = await seen('viewer', id, q.id);
    expect(declined.mine).toMatchObject({ mark: 'wrong', note: 'The VPN is not set up yet.' });
    // Answered: nobody waits now, and a second answer to the same ask is refused.
    expect((await seen('participant', id, q.id)).waiting).toEqual([]);
    expect(
      await errorOf(await mark('participant', id, { question: q.id, ask: key, mark: 'right' })),
    ).toBe('not_waiting');
    // Asking again clears the note and waits once more.
    const again = await (await ask('viewer', id, q.id)).json<AnswerResult>();
    expect(again.question.mine).toMatchObject({ mark: 'waiting', tries: 2 });
    expect(again.question.mine).not.toHaveProperty('note');
    expect(again.mine.passed).toBeUndefined();
    expect(
      (await mark('participant', id, { question: q.id, ask: key, mark: 'right' })).status,
    ).toBe(200);
    const after = await (await kit.call('viewer', 'GET', `${base}/${id}`)).json<CourseResponse>();
    expect(after.steps.find((s) => s.id === deploys.id)?.mine?.done).toBe(true);
    expect(after.course.mine.passed).toBe(T0);
  });

  it('refuses an ask nobody made, and a note on a sign-off is dropped', async () => {
    const { id, q } = await signOffCourse();
    expect(
      await errorOf(await mark('participant', id, { question: q.id, ask: 'nope', mark: 'right' })),
    ).toBe('not_waiting');
    expect(await errorOf(await mark('participant', id, { question: q.id, mark: 'right' }))).toBe(
      'not_waiting',
    );
    await ask('viewer', id, q.id);
    // By the learner's id still works for the signer, and a note with Signed Off is not kept.
    expect(
      (
        await mark('participant', id, {
          question: q.id,
          person: 'user_v',
          mark: 'right',
          note: 'Great',
        })
      ).status,
    ).toBe(200);
    expect((await seen('viewer', id, q.id)).mine).not.toHaveProperty('note');
  });

  it('is pushed to the index while it waits, for its signer, and leaves once answered', async () => {
    const { id, q, deploys } = await signOffCourse();
    const env = kit.db.env;
    const pushes = async () => coursePushes(env, (await getDocument(env, 'kb'))!);
    expect((await pushes()).find((c) => c.id === id)).not.toHaveProperty('signOffs');
    await ask('viewer', id, q.id);
    expect((await pushes()).find((c) => c.id === id)?.signOffs).toEqual([
      {
        questionId: q.id,
        stepId: deploys.id,
        learnerId: 'user_v',
        learnerName: 'Vic',
        signerId: 'user_p',
        what: 'The laptop is set up',
        askedAt: T0,
      },
    ]);
    await mark('participant', id, {
      question: q.id,
      ask: await askOf(q.id, 'user_v'),
      mark: 'right',
    });
    expect((await pushes()).find((c) => c.id === id)).not.toHaveProperty('signOffs');
  });
});
