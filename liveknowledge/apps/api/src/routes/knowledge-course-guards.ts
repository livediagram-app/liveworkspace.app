// Courses' shared guards and helpers (knowledge-course-routes.ts): refusals, who builds and who answers, request bodies.
import { isAccountId } from '@liveworkspace/auth-client';
import {
  COURSE_ANSWERS_PER_MINUTE,
  COURSE_PEOPLE_MAX,
  COURSES_MAX,
  type CourseCounts,
  type QuestionAuthor,
} from '@liveknowledge/api-schema';
import type { Course, Learner, Step } from '../knowledge/courses-store';
import { pageCreatorOf, readerOf } from '../knowledge/knowledge-caller';
import { audienceOf } from '../knowledge/reading-people';
import { audienceChoices } from '../knowledge/course-audiences';
import type { Requirement } from '../knowledge/page-reading';
import { json } from '../responses';
import type { DocumentDTO } from '../types';
import type { KnowledgeRoute } from './knowledge-routes';
import { createReactionRate } from './knowledge-reaction-routes';

export type Refusal =
  | 'forbidden'
  | 'not_found'
  | 'invalid_change'
  | 'courses_full'
  | 'steps_full'
  | 'questions_full'
  | 'too_many_people'
  | 'course_needs_person'
  | 'not_open'
  | 'no_steps'
  | 'wrong_style'
  | 'not_signer'
  | 'not_waiting'
  | 'courses_too_fast'
  | 'reminded_today'
  | 'audience_not_allowed'
  | 'last_step';

export const REFUSALS: Record<Refusal, { status: number; message: string }> = {
  last_step: { status: 409, message: 'A course keeps at least one page. Add another first.' },
  audience_not_allowed: {
    status: 403,
    message:
      'Everyone in the Team is for an admin of the knowledgebase’s team, and The Whole Organisation for an admin of its ' +
      'organisation, each in person (never through a token). Chosen People is open to any Editor.',
  },
  forbidden: {
    status: 403,
    message: 'Only an Editor of this knowledgebase may build its courses.',
  },
  not_found: { status: 404, message: 'There is no such course, step or question here.' },
  invalid_change: { status: 400, message: 'That change is not one a course takes.' },
  courses_full: { status: 409, message: `A knowledgebase holds at most ${COURSES_MAX} courses.` },
  steps_full: { status: 409, message: 'This course holds as many pages as it can.' },
  questions_full: { status: 409, message: 'This step holds as many questions as it can.' },
  too_many_people: {
    status: 400,
    message: `A course can be assigned to at most ${COURSE_PEOPLE_MAX} chosen people.`,
  },
  course_needs_person: {
    status: 403,
    message:
      'Only the learner, signed in, answers. Agents and guests build and read courses, never answer them.',
  },
  not_open: {
    status: 409,
    message: 'This course is a Draft. An Editor opens it before anyone takes it.',
  },
  no_steps: { status: 409, message: 'Add a page to the course before opening it.' },
  wrong_style: { status: 400, message: "That answer does not fit this question's style." },
  not_signer: { status: 403, message: 'Only the person named on this Sign-off signs it off.' },
  not_waiting: {
    status: 409,
    message: 'This sign-off has already been answered. Nobody is waiting on it now.',
  },
  courses_too_fast: { status: 429, message: 'Too many answers in a minute. Try again shortly.' },
  reminded_today: {
    status: 429,
    message: 'People were asked about this course in the last day. Remind again tomorrow.',
  },
};

export const refused = (code: Refusal, extra?: { message?: string; nextAt?: number }) =>
  json(
    {
      error: code,
      message: extra?.message ?? REFUSALS[code].message,
      ...(extra?.nextAt ? { nextAt: extra.nextAt } : {}),
    },
    { status: REFUSALS[code].status },
  );

export const rate = createReactionRate(COURSE_ANSWERS_PER_MINUTE);

/** A person signed in, in person: never a guest, a link visitor without an account, or an agent's token. */
export const personOf = (ctx: KnowledgeRoute['ctx']): string | null => {
  const person = pageCreatorOf(ctx);
  return person && isAccountId(person) && readerOf(ctx).kind === 'person' ? person : null;
};

/** Whoever builds: an Editor of the whole knowledgebase, in person or through a token (an agent's writes are
 *  suggestions, set where they land). */
export const buildsOf = ({ ctx, grant }: KnowledgeRoute) =>
  grant.role === 'edit' && grant.tabScope === null && (personOf(ctx) !== null || !!ctx.token);

export const isAgent = (ctx: KnowledgeRoute['ctx']) => readerOf(ctx).kind === 'agent';

export const authorOf = (ctx: KnowledgeRoute['ctx']): QuestionAuthor => {
  const reader = readerOf(ctx);
  if (reader.kind === 'agent') return { kind: 'agent', name: reader.name };
  const person = personOf(ctx);
  return person ? { kind: 'person', id: person } : { kind: 'person' };
};

export const newId = () => crypto.randomUUID();

export const titleOfTab = (document: DocumentDTO, tab: string): string | undefined =>
  document.tabs.find((t) => t.id === tab)?.name?.trim() || undefined;

export const liveSteps = (document: DocumentDTO, steps: Step[]) =>
  steps.filter((s) => document.tabs.some((t) => t.id === s.tab));

/** Who the course is for, as Required Reading reckons its audience. The Organisation counts the team now and every
 *  other learner as they start (courses.md "The Organisation"). */
export async function audienceIds(
  document: DocumentDTO,
  env: KnowledgeRoute['ctx']['env'],
  course: Course,
  starters: string[],
) {
  const requirement = {
    tab: course.id,
    audience: course.audience === 'people' ? 'people' : 'everyone',
    people: course.people,
    setBy: course.createdBy,
    askedAt: course.createdAt,
    round: 1,
  } satisfies Requirement;
  return audienceOf(env, document, requirement, starters, Date.now());
}

/** Whether a learner is one of the course's audience: on its list (the team, or the chosen), or anyone at all for The
 *  Organisation, which asks every member of every team in it and counts each as they start. */
export const isOfAudience = (
  course: Pick<Course, 'audience'>,
  audience: ReadonlySet<string>,
  person: string,
): boolean => course.audience === 'organisation' || audience.has(person);

/** A course's counts (courses.md "Progress and who sees it"): its audience alone. Someone who took it without being
 *  asked, or was taken off Chosen People, keeps their row in Results, apart, and is never counted. */
export function courseCounts(
  course: Pick<Course, 'audience'>,
  audience: readonly string[],
  learners: readonly Learner[],
): CourseCounts {
  const asked = new Set(audience);
  const counted = learners.filter((l) => isOfAudience(course, asked, l.person));
  const assigned =
    course.audience === 'organisation'
      ? new Set([...audience, ...counted.map((l) => l.person)]).size
      : asked.size;
  return {
    assigned,
    started: counted.length,
    passed: counted.filter((l) => l.passedAt).length,
  };
}

export const readBody = async (request: Request): Promise<Record<string, unknown> | null> => {
  try {
    const body: unknown = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

export const text = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null;

/** A new or copied course's audience, as the caller may set it (courses.md "Assigning"): the one asked for while they
 *  may pick it, else Everyone in the Team for a team's admin, else just the person making it. */
export async function allowedAudience(
  route: KnowledgeRoute,
  wanted: Course['audience'],
  people: readonly string[],
): Promise<{ audience: Course['audience']; people: string[] }> {
  const person = personOf(route.ctx);
  if (wanted === 'people') return { audience: 'people', people: [...people] };
  const choices = await audienceChoices(route.ctx.env, route.document, person);
  if (choices[wanted === 'everyone' ? 'everyone' : 'organisation'])
    return { audience: wanted, people: [] };
  if (choices.everyone) return { audience: 'everyone', people: [] };
  return { audience: 'people', people: person ? [person] : [] };
}
