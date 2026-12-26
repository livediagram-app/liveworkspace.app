// The open courses as the index takes them (docs/specs/030-knowledgebase/courses.md "Where it shows";
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes", `PUT /app/items/:id/courses`):
// each course's audience, who asked it to be completed and when, and each learner's progress. The index resolves
// Everyone and The Organisation to people and makes the Inbox rows. Owed a minute after any change a course takes
// (COURSES_OWED), run off the request's path, retried after COURSES_RETRY_MS while the index is away.
import { cutText } from '@liveknowledge/document';
import { reportServerEvent } from '../server-telemetry';
import { isAccountId } from '@liveworkspace/auth-client';
import { pushFailureOf } from '@liveworkspace/index-app';
import {
  COURSE_ASKER_NAME_MAX,
  COURSE_DESCRIPTION_MAX,
  COURSE_LEARNERS_MAX,
  COURSE_PEOPLE_MAX,
  COURSES_PUSH_MAX,
  COURSE_TITLE_MAX,
  type CourseLearnerPush,
  type CoursePush,
  type CourseSignOffPush,
} from '@liveworkspace/index-client';
import { getDocument } from '../db';
import { indexAppClient } from '../index-service';
import { getParticipant } from '../person/profiles';
import type { DocumentDTO, DocumentEnv } from '../types';
import { signOffPushesOf } from './course-sign-offs';
import {
  allCourses,
  allLearners,
  allSteps,
  questionsOf,
  stepsDoneOf,
  type Course,
  type Learner,
  type Step,
} from './courses-store';

/** How long a failed push waits before it is tried again. */
export const COURSES_RETRY_MS = 5 * 60_000;

/** One open course as the push carries it; null for one with no page left to take. */
export function coursePushOf(
  course: Course,
  steps: readonly Step[],
  tabs: ReadonlySet<string>,
  learners: readonly Learner[],
  done: readonly { step: string; person: string }[],
  askedByName: string | undefined,
  /** Its sign-offs waiting on their signers (course-sign-offs.ts). */
  signOffs: readonly CourseSignOffPush[] = [],
): CoursePush | null {
  const live = new Set(
    steps.filter((s) => s.course === course.id && tabs.has(s.tab)).map((s) => s.id),
  );
  if (live.size === 0) return null;
  const doneOf = new Map<string, number>();
  for (const d of done) if (live.has(d.step)) doneOf.set(d.person, (doneOf.get(d.person) ?? 0) + 1);
  const learnerPushes: CourseLearnerPush[] = learners
    .filter((l) => isAccountId(l.person))
    .sort((a, b) => b.startedAt - a.startedAt || (a.person < b.person ? -1 : 1))
    .slice(0, COURSE_LEARNERS_MAX)
    .map((l) => ({
      personId: l.person,
      done: Math.min(doneOf.get(l.person) ?? 0, live.size),
      total: live.size,
      startedAt: l.startedAt,
      ...(l.passedAt ? { passedAt: l.passedAt } : {}),
    }));
  const people =
    course.audience === 'people'
      ? [...new Set(course.people.filter(isAccountId))].slice(0, COURSE_PEOPLE_MAX)
      : undefined;
  return {
    id: course.id,
    title: cutText(course.title, COURSE_TITLE_MAX),
    // What it covers, for a team's and an organisation's Courses tab.
    ...(course.description?.trim()
      ? { description: cutText(course.description.trim(), COURSE_DESCRIPTION_MAX) }
      : {}),
    steps: live.size,
    ...(course.dueAt ? { dueAt: course.dueAt } : {}),
    audience: course.audience,
    ...(people ? { people } : {}),
    ...(course.askedBy && isAccountId(course.askedBy)
      ? {
          askedBy: {
            id: course.askedBy,
            name: (askedByName ?? '').slice(0, COURSE_ASKER_NAME_MAX),
          },
        }
      : {}),
    askedAt: course.askedAt ?? course.updatedAt,
    learners: learnerPushes,
    ...(signOffs.length > 0 ? { signOffs: [...signOffs] } : {}),
  };
}

/** Every open course's push, newest ask first, at most the push's cap. A chosen-people course with nobody left is
 *  left out: it asks no one. */
export async function coursePushes(env: DocumentEnv, document: DocumentDTO): Promise<CoursePush[]> {
  const open = (await allCourses(env)).filter((c) => c.state === 'open');
  if (open.length === 0) return [];
  const [steps, learners, done] = await Promise.all([
    allSteps(env),
    allLearners(env),
    Promise.all(open.map((c) => stepsDoneOf(env, c.id))),
  ]);
  const tabs = new Set(document.tabs.map((t) => t.id));
  // Each course's sign-offs waiting on their signers, on its pages still there (courses.md "Sign-off").
  const signOffs = await Promise.all(
    open.map(async (c) =>
      signOffPushesOf(
        env,
        await questionsOf(env, c.id),
        new Set(steps.filter((s) => s.course === c.id && tabs.has(s.tab)).map((s) => s.id)),
      ),
    ),
  );
  const askers = [...new Set(open.flatMap((c) => (c.askedBy ? [c.askedBy] : [])))];
  const names = new Map(
    await Promise.all(
      askers.map(async (id) => [id, (await getParticipant(env, id))?.name] as const),
    ),
  );
  return open
    .map((c, i) =>
      coursePushOf(
        c,
        steps,
        tabs,
        learners.get(c.id) ?? [],
        done[i]!,
        c.askedBy ? names.get(c.askedBy) : undefined,
        signOffs[i],
      ),
    )
    .filter((p): p is CoursePush => p !== null && !(p.audience === 'people' && !p.people?.length))
    .sort((a, b) => b.askedAt - a.askedAt || (a.id < b.id ? -1 : 1))
    .slice(0, COURSES_PUSH_MAX);
}

/** The push: answers when to try again, or null when it is done. */
export async function pushCourses(
  env: DocumentEnv,
  documentId: string,
  now: number,
): Promise<number | null> {
  const client = indexAppClient(env);
  if (!client) return null;
  const document = await getDocument(env, documentId);
  if (!document) return null;
  const pushes = await coursePushes(env, document);
  try {
    await client.pushCourses(documentId, pushes);
    console.info('[courses] pushed', { documentId, courses: pushes.length });
    return null;
  } catch (error) {
    // An item the index does not hold takes no push.
    if (pushFailureOf(error) === 'gone') return null;
    console.warn('[courses] push failed', { documentId, error: String(error) });
    await reportServerEvent(env, 'Error', 'Warning', 'Courses.PushFailed').catch(() => {});
    return now + COURSES_RETRY_MS;
  }
}
