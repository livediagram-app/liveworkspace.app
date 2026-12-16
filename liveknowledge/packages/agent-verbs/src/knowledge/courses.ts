// What the course tools and commands do (docs/specs/030-knowledgebase/courses.md "Agents build, people answer"; Work
// Tracker 1872), shared by the MCP and the CLI so both answer alike: the knowledgebase's courses listed, and who one
// is for set: Everyone in the Team, The Whole Organisation, or Chosen People named by name or account id. The api holds
// the rules (who may pick each audience, at most 200 people); a name nobody has, or two people share, is said in
// words before any change.
import type { ApiClient } from '@liveworkspace/api-client';
import type {
  CourseAudience,
  CourseCandidate,
  CourseResponse,
  CoursesResponse,
  CourseSummary,
} from '@liveknowledge/api-schema';
import { jsonBody, knowledgePath } from './paths';

type Api = Pick<ApiClient, 'json'>;

/** A course as an agent reads it. */
export type CourseRow = {
  id: string;
  title: string;
  state: CourseSummary['state'];
  audience: CourseAudience;
  steps: number;
  dueAt?: number;
  assigned: number;
  started: number;
  passed: number;
};

export const courseRowOf = (c: CourseSummary): CourseRow => ({
  id: c.id,
  title: c.title,
  state: c.state,
  audience: c.audience,
  steps: c.steps,
  ...(c.dueAt ? { dueAt: c.dueAt } : {}),
  assigned: c.counts.assigned,
  started: c.counts.started,
  passed: c.counts.passed,
});

/** The words for who a course is for, as the editor says them. */
export const AUDIENCE_WORDS: Readonly<Record<CourseAudience, string>> = {
  everyone: 'Everyone in the Team',
  people: 'Chosen People',
  organisation: 'The Whole Organisation',
};

/** The courses the connection may see (Drafts too for an Editor's), theirs first: one request. */
export async function listCourses(api: Api, documentId: string): Promise<CoursesResponse> {
  return api.json<CoursesResponse>(knowledgePath(documentId, 'courses'));
}

/** Why a course could not be named or its people resolved, in words. */
export class CourseAssignStopped extends Error {}

const lower = (s: string) => s.trim().toLocaleLowerCase();

/** One course by its id or its title (ignoring case), when one course alone has that title. */
export function courseNamed(courses: readonly CourseSummary[], ref: string): CourseSummary {
  const byId = courses.find((c) => c.id === ref.trim());
  if (byId) return byId;
  const titled = courses.filter((c) => lower(c.title) === lower(ref));
  if (titled.length === 1) return titled[0]!;
  const list = courses.map((c) => `"${c.title}" (${c.id})`).join(', ');
  if (titled.length > 1)
    throw new CourseAssignStopped(
      `${titled.length} courses are called "${ref.trim()}": name one by its id. ${list}.`,
    );
  throw new CourseAssignStopped(
    courses.length
      ? `No course is called "${ref.trim()}". Courses here: ${list}.`
      : 'This knowledgebase has no courses yet.',
  );
}

/** Each name or id as the one candidate it names: an account id, or a name one candidate alone has (ignoring case). */
export function peopleNamed(
  candidates: readonly CourseCandidate[],
  refs: readonly string[],
): string[] {
  const ids: string[] = [];
  const who = () =>
    candidates.length
      ? `People who can be chosen: ${candidates.map((c) => `${c.name} (${c.id})`).join(', ')}.`
      : 'Nobody can be chosen yet: share the knowledgebase with a team first.';
  for (const ref of refs) {
    const byId = candidates.find((c) => c.id === ref.trim());
    if (byId) {
      ids.push(byId.id);
      continue;
    }
    const named = candidates.filter((c) => lower(c.name) === lower(ref));
    if (named.length === 1) {
      ids.push(named[0]!.id);
      continue;
    }
    throw new CourseAssignStopped(
      named.length > 1
        ? `${named.length} people are called "${ref.trim()}": name them by id. ${who()}`
        : `Nobody here is called "${ref.trim()}". ${who()}`,
    );
  }
  return [...new Set(ids)];
}

export type CourseAssign = {
  audience?: CourseAudience;
  /** Chosen People, the whole list. */
  people?: readonly string[];
  /** Chosen People to add to the list as it is. */
  add?: readonly string[];
  /** Chosen People to take off the list as it is (their answers are kept). */
  remove?: readonly string[];
};

export type CourseAssigned = {
  course: CourseRow;
  /** Chosen People by name, when that is who it is for. */
  people: { id: string; name: string }[];
};

/**
 * Who the course is for, set: one read of the courses, for Chosen People one of the course as its builder sees it
 * (its people and `candidates`), then one change. People are named by name or id; `add` and `remove` change the list as it stands.
 */
export async function assignCourse(
  api: Api,
  documentId: string,
  ref: string,
  ask: CourseAssign,
): Promise<CourseAssigned> {
  const naming = !!(ask.people?.length || ask.add?.length || ask.remove?.length);
  const audience = ask.audience ?? (naming ? 'people' : undefined);
  if (!audience)
    throw new CourseAssignStopped(
      'Say who it is for: audience (everyone, organisation or people), or people, add or remove.',
    );
  if (audience !== 'people' && naming)
    throw new CourseAssignStopped(
      `${AUDIENCE_WORDS[audience]} names nobody: send people, add or remove only with Chosen People.`,
    );
  const { courses } = await listCourses(api, documentId);
  const course = courseNamed(courses, ref);
  const path = knowledgePath(documentId, 'courses', course.id);
  let body: { audience: CourseAudience; people?: string[] } = { audience };
  if (audience === 'people') {
    const built = await api.json<CourseResponse>(`${path}?as=build`);
    const candidates = built.candidates ?? [];
    const now = built.course.audience === 'people' ? (built.course.people ?? []) : [];
    const base = ask.people?.length ? peopleNamed(candidates, ask.people) : now;
    const added = peopleNamed(candidates, ask.add ?? []);
    const removed = new Set(peopleNamed(candidates, ask.remove ?? []));
    const people = [...new Set([...base, ...added])].filter((id) => !removed.has(id));
    if (people.length === 0)
      throw new CourseAssignStopped(
        'That leaves nobody: Chosen People needs at least one person. Name who it is for with people or add.',
      );
    body = { audience, people };
  }
  // The change answers as the builder reads it, candidates and all, so the people are named without another read.
  const changed = await api.json<CourseResponse>(path, jsonBody('PUT', body));
  const names = new Map((changed.candidates ?? []).map((c) => [c.id, c.name]));
  return {
    course: courseRowOf(changed.course),
    people: (changed.course.people ?? []).map((id) => ({ id, name: names.get(id) ?? 'Someone' })),
  };
}
