// Sign-offs waiting on their signers (docs/specs/030-knowledgebase/courses.md "Sign-off", Work Tracker 1880): who has
// asked, as the signer sees them on the step, and as the courses push carries them to the signer's Inbox. An ask is
// named to the signer by `ask`, a digest of the question and the learner, never the learner's account id (a signer
// may read the knowledgebase as a Viewer, who is given no account ids).
import { cutText } from '@liveknowledge/document';
import { isAccountId } from '@liveworkspace/auth-client';
import {
  COURSE_LEARNER_NAME_MAX,
  COURSE_SIGN_OFF_WHAT_MAX,
  COURSE_SIGN_OFFS_MAX,
  type CourseSignOffPush,
} from '@liveworkspace/index-client';
import type { SignOffAsk } from '@liveknowledge/api-schema';
import { getParticipants } from '../person/profiles';
import type { DocumentEnv } from '../types';
import { waitingAnswersOf, type Answer, type Question } from './courses-store';

/** The most asks the signer's step lists, and one read takes. */
export const SIGN_OFF_ASKS_MAX = COURSE_SIGN_OFFS_MAX;

const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** An ask's name for its signer: the first 32 hex of SHA-256 over the question and the learner. */
export async function askOf(question: string, learner: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${question}\n${learner}`),
  );
  return hex(digest).slice(0, 32);
}

/** The live Sign-off questions this person signs, on the given live steps. */
export const signedBy = (
  questions: readonly Question[],
  person: string,
  liveSteps: ReadonlySet<string>,
): Question[] =>
  questions.filter(
    (q) =>
      q.status === 'live' &&
      q.body.style === 'sign_off' &&
      q.body.signer === person &&
      liveSteps.has(q.step),
  );

/** Each of the signer's questions with the learners waiting on it, oldest ask first, each named (Someone when their
 *  profile can't be read). One read of the waiting asks, one of the names. */
export async function asksBySigner(
  env: DocumentEnv,
  questions: readonly Question[],
): Promise<Map<string, SignOffAsk[]>> {
  const out = new Map<string, SignOffAsk[]>(questions.map((q) => [q.id, []]));
  if (questions.length === 0) return out;
  const waiting = await waitingAnswersOf(
    env,
    questions.map((q) => q.id),
    SIGN_OFF_ASKS_MAX,
  );
  const people = await getParticipants(env, [...new Set(waiting.map((a) => a.person))]);
  for (const a of waiting) {
    const who = people.get(a.person);
    out.get(a.question)?.push({
      ask: await askOf(a.question, a.person),
      name: who?.name?.trim() || 'Someone',
      ...(who?.color ? { color: who.color } : {}),
      at: a.at,
    });
  }
  return out;
}

/** The waiting answer an ask names on a question, or null when none waits (already signed off or declined). */
export async function waitingAsk(
  env: DocumentEnv,
  question: string,
  ask: string,
): Promise<Answer | null> {
  for (const a of await waitingAnswersOf(env, [question], SIGN_OFF_ASKS_MAX)) {
    if ((await askOf(a.question, a.person)) === ask) return a;
  }
  return null;
}

/** A course's waiting sign-offs as its push carries them (one-explorer-contracts.md "What an item pushes"): live
 *  Sign-off questions on live steps whose learner and signer are accounts and not the same person, oldest ask first,
 *  at most COURSE_SIGN_OFFS_MAX, each learner named. */
export async function signOffPushesOf(
  env: DocumentEnv,
  questions: readonly Question[],
  liveSteps: ReadonlySet<string>,
): Promise<CourseSignOffPush[]> {
  const signOffs = questions.filter(
    (q) =>
      q.status === 'live' &&
      q.body.style === 'sign_off' &&
      isAccountId(q.body.signer) &&
      liveSteps.has(q.step),
  );
  if (signOffs.length === 0) return [];
  const byId = new Map(signOffs.map((q) => [q.id, q]));
  const waiting = (
    await waitingAnswersOf(
      env,
      signOffs.map((q) => q.id),
      COURSE_SIGN_OFFS_MAX * 2,
    )
  ).filter((a) => {
    const q = byId.get(a.question);
    return q?.body.style === 'sign_off' && isAccountId(a.person) && a.person !== q.body.signer;
  });
  const kept = waiting.slice(0, COURSE_SIGN_OFFS_MAX);
  if (kept.length === 0) return [];
  const people = await getParticipants(env, [...new Set(kept.map((a) => a.person))]);
  return kept.map((a) => {
    const q = byId.get(a.question)!;
    const body = q.body as Extract<Question['body'], { style: 'sign_off' }>;
    return {
      questionId: q.id,
      stepId: q.step,
      learnerId: a.person,
      learnerName: (people.get(a.person)?.name?.trim() || 'Someone').slice(
        0,
        COURSE_LEARNER_NAME_MAX,
      ),
      signerId: body.signer,
      what: cutText(body.what.trim() || q.prompt, COURSE_SIGN_OFF_WHAT_MAX),
      askedAt: a.at,
    };
  });
}
