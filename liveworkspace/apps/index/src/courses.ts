// Courses in the Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes" and
// "Inbox"; liveknowledge/docs/specs/030-knowledgebase/courses.md "Where it shows"): a knowledgebase pushes its whole
// set of open courses, which replaces its rows in one batch. The index resolves each course's audience to members
// (people's ids, or team scopes: the item's team for `everyone`, every team of its organisation for `organisation`,
// asked of accounts as the app cannot see it), so the Inbox read is one indexed walk from the reader's id and teams.
import {
  COURSE_ASKER_NAME_MAX,
  COURSE_LEARNERS_MAX,
  COURSE_PEOPLE_MAX,
  COURSE_STEPS_MAX,
  COURSE_TITLE_MAX,
  COURSE_DESCRIPTION_MAX,
  COURSES_PUSH_MAX,
  COURSE_LEARNER_NAME_MAX,
  COURSE_SIGN_OFF_WHAT_MAX,
  COURSE_SIGN_OFFS_MAX,
  isCourseAudience,
  type App,
  type CourseLearnerPush,
  type CoursePush,
  type CourseSignOffPush,
  type InboxCourse,
  type InboxSignOff,
} from '@liveworkspace/index-client';
import { accountsOrganisationTeams, type OrganisationTeams } from './accounts-access';
import { teamScope } from './auth';
import { isId } from './codec';
import { clip, isCount, isTime } from './collab-parse';
import type { Env } from './env';
import { json, noContent, readObject } from './http';

/** A course's id, at most (the index's id bound). */
const COURSE_ID_MAX = 128;

type Parsed<T> = { ok: T } | { fault: string };

const fault = (at: string): { fault: string } => ({ fault: at });

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function parseLearner(value: unknown, at: string): Parsed<CourseLearnerPush> {
  if (!isObject(value)) return fault(at);
  if (!isId(value.personId)) return fault(`${at}.personId`);
  if (!isCount(value.total)) return fault(`${at}.total`);
  if (!isCount(value.done) || value.done > value.total) return fault(`${at}.done`);
  if (!isTime(value.startedAt)) return fault(`${at}.startedAt`);
  if (value.passedAt !== undefined && !isTime(value.passedAt)) return fault(`${at}.passedAt`);
  return {
    ok: {
      personId: value.personId,
      done: value.done,
      total: value.total,
      startedAt: Math.floor(value.startedAt),
      ...(value.passedAt !== undefined ? { passedAt: Math.floor(value.passedAt) } : {}),
    },
  };
}

const isKey = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= COURSE_ID_MAX;

/** One Sign-off waiting on its signer (courses.md "Sign-off"): the learner and the signer are accounts and never the
 *  same person; the learner's name and what is confirmed are cut to their caps. */
function parseSignOff(value: unknown, at: string): Parsed<CourseSignOffPush> {
  if (!isObject(value)) return fault(at);
  if (!isKey(value.questionId)) return fault(`${at}.questionId`);
  if (!isKey(value.stepId)) return fault(`${at}.stepId`);
  if (!isId(value.learnerId)) return fault(`${at}.learnerId`);
  if (!isId(value.signerId) || value.signerId === value.learnerId) return fault(`${at}.signerId`);
  const learnerName = clip(value.learnerName, COURSE_LEARNER_NAME_MAX);
  if (learnerName === null) return fault(`${at}.learnerName`);
  const what = clip(value.what, COURSE_SIGN_OFF_WHAT_MAX);
  if (what === null) return fault(`${at}.what`);
  if (!isTime(value.askedAt)) return fault(`${at}.askedAt`);
  return {
    ok: {
      questionId: value.questionId,
      stepId: value.stepId,
      learnerId: value.learnerId,
      learnerName,
      signerId: value.signerId,
      what,
      askedAt: Math.floor(value.askedAt),
    },
  };
}

function parseSignOffs(value: unknown, at: string): Parsed<CourseSignOffPush[] | undefined> {
  if (value === undefined) return { ok: undefined };
  if (!Array.isArray(value) || value.length > COURSE_SIGN_OFFS_MAX) return fault(at);
  const out: CourseSignOffPush[] = [];
  const seen = new Set<string>();
  for (const [i, raw] of value.entries()) {
    const one = parseSignOff(raw, `${at}[${i}]`);
    if ('fault' in one) return one;
    const key = `${one.ok.questionId}\n${one.ok.learnerId}`;
    if (seen.has(key)) return fault(`${at}[${i}].learnerId`);
    seen.add(key);
    out.push(one.ok);
  }
  return { ok: out.length > 0 ? out : undefined };
}

/** One pushed course, checked and clipped, or the path of its first fault (`courses[2].people`). */
export function parseCourse(value: unknown, at = 'course'): Parsed<CoursePush> {
  if (!isObject(value)) return fault(at);
  const c = value;
  if (typeof c.id !== 'string' || c.id.length === 0 || c.id.length > COURSE_ID_MAX)
    return fault(`${at}.id`);
  const title = clip(c.title, COURSE_TITLE_MAX);
  if (title === null) return fault(`${at}.title`);
  let description: string | undefined;
  if (c.description !== undefined) {
    const cut = clip(c.description, COURSE_DESCRIPTION_MAX);
    if (cut === null) return fault(`${at}.description`);
    description = cut;
  }
  if (!isCount(c.steps) || c.steps < 1 || c.steps > COURSE_STEPS_MAX) return fault(`${at}.steps`);
  if (c.dueAt !== undefined && !isTime(c.dueAt)) return fault(`${at}.dueAt`);
  if (!isCourseAudience(c.audience)) return fault(`${at}.audience`);
  let people: string[] | undefined;
  if (c.audience === 'people') {
    if (
      !Array.isArray(c.people) ||
      c.people.length === 0 ||
      c.people.length > COURSE_PEOPLE_MAX ||
      !c.people.every(isId) ||
      new Set(c.people).size !== c.people.length
    )
      return fault(`${at}.people`);
    people = c.people as string[];
  } else if (c.people !== undefined) return fault(`${at}.people`);
  let askedBy: CoursePush['askedBy'];
  if (c.askedBy !== undefined) {
    const a = c.askedBy;
    const name = isObject(a) ? clip(a.name, COURSE_ASKER_NAME_MAX) : null;
    if (!isObject(a) || !isId(a.id) || name === null) return fault(`${at}.askedBy`);
    askedBy = { id: a.id, name };
  }
  if (!isTime(c.askedAt)) return fault(`${at}.askedAt`);
  if (!Array.isArray(c.learners) || c.learners.length > COURSE_LEARNERS_MAX)
    return fault(`${at}.learners`);
  const learners: CourseLearnerPush[] = [];
  const seen = new Set<string>();
  for (const [i, raw] of c.learners.entries()) {
    const learner = parseLearner(raw, `${at}.learners[${i}]`);
    if ('fault' in learner) return learner;
    if (seen.has(learner.ok.personId)) return fault(`${at}.learners[${i}].personId`);
    seen.add(learner.ok.personId);
    learners.push(learner.ok);
  }
  const signOffs = parseSignOffs(c.signOffs, `${at}.signOffs`);
  if ('fault' in signOffs) return signOffs;
  return {
    ok: {
      id: c.id,
      title,
      ...(description ? { description } : {}),
      steps: c.steps,
      ...(c.dueAt !== undefined ? { dueAt: Math.floor(c.dueAt) } : {}),
      audience: c.audience,
      ...(people ? { people } : {}),
      ...(askedBy ? { askedBy } : {}),
      askedAt: Math.floor(c.askedAt),
      learners,
      ...(signOffs.ok ? { signOffs: signOffs.ok } : {}),
    },
  };
}

/** The whole push: at most COURSES_PUSH_MAX, ids unique; or the path of its first fault. */
export function parseCourses(body: Record<string, unknown> | null): Parsed<CoursePush[]> {
  if (!body || !Array.isArray(body.courses)) return fault('courses');
  if (body.courses.length > COURSES_PUSH_MAX) return fault('courses');
  const courses: CoursePush[] = [];
  const ids = new Set<string>();
  for (const [i, raw] of body.courses.entries()) {
    const course = parseCourse(raw, `courses[${i}]`);
    if ('fault' in course) return course;
    if (ids.has(course.ok.id)) return fault(`courses[${i}].id`);
    ids.add(course.ok.id);
    courses.push(course.ok);
  }
  return { ok: courses };
}

/** The team scopes an `organisation` course reaches: every team of the item's team's organisation as accounts says
 *  now; while it can't say, the teams this item's courses reached before (and the item's own team), so a push in
 *  that moment loses no one. */
async function organisationScopes(
  env: Env,
  itemId: string,
  teamId: string,
  organisationTeams: OrganisationTeams,
): Promise<string[]> {
  const teams = await organisationTeams({ teamId });
  if (teams) return [...new Set([teamId, ...teams])].map(teamScope);
  const { results } = await env.INDEX_DB.prepare(
    `SELECT DISTINCT member FROM item_course_audience WHERE item_id = ? AND member LIKE 't:%'`,
  )
    .bind(itemId)
    .all<{ member: string }>();
  return [...new Set([teamScope(teamId), ...results.map((r) => r.member)])];
}

/** `PUT /app/items/:id/courses` (the item is the app's own, checked by the caller): replaces the item's rows. An
 *  archived item keeps no Inbox, as for its updates: its push is taken and dropped. A personal item has no team, so
 *  `everyone` and `organisation` reach no one there. */
export async function pushCourses(
  request: Request,
  env: Env,
  app: App,
  item: { id: string; team_id: string | null; scope: string },
  organisationTeams: OrganisationTeams = accountsOrganisationTeams(env),
): Promise<Response> {
  const parsed = parseCourses(await readObject(request));
  if ('fault' in parsed)
    return json({ error: 'invalid_courses', fault: parsed.fault }, { status: 400 });
  if (item.scope.startsWith('a:')) return noContent();
  const courses = parsed.ok;
  const team = item.team_id;
  const orgScopes =
    team && courses.some((c) => c.audience === 'organisation')
      ? await organisationScopes(env, item.id, team, organisationTeams)
      : [];
  const membersOf = (c: CoursePush): string[] => {
    if (c.audience === 'people') return c.people ?? [];
    if (!team) return [];
    return c.audience === 'everyone' ? [teamScope(team)] : orgScopes;
  };
  const rows = JSON.stringify(
    courses.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description ?? null,
      steps: c.steps,
      dueAt: c.dueAt ?? null,
      audience: c.audience,
      askedBy: c.askedBy ? JSON.stringify(c.askedBy) : null,
      askedAt: c.askedAt,
    })),
  );
  const audience = JSON.stringify(
    courses.flatMap((c) => membersOf(c).map((member) => [member, c.id, c.askedAt])),
  );
  const learners = JSON.stringify(
    courses.flatMap((c) =>
      c.learners.map((l) => [c.id, l.personId, l.done, l.total, l.startedAt, l.passedAt ?? null]),
    ),
  );
  const signOffs = JSON.stringify(
    courses.flatMap((c) =>
      (c.signOffs ?? []).map((o) => [
        c.id,
        o.questionId,
        o.learnerId,
        o.stepId,
        o.learnerName,
        o.signerId,
        o.what,
        o.askedAt,
      ]),
    ),
  );
  const db = env.INDEX_DB;
  // Each table one statement through json_each, under D1's bound-parameter cap whatever the count. The audience,
  // learners and sign-offs go with their course by its foreign key.
  await db.batch([
    db.prepare('DELETE FROM item_courses WHERE item_id = ?').bind(item.id),
    db
      .prepare(
        `INSERT INTO item_courses
           (item_id, course_id, app, title, description, steps, due_at, audience, asked_by, asked_at)
         SELECT ?1, json_extract(value, '$.id'), ?2, json_extract(value, '$.title'),
           json_extract(value, '$.description'), json_extract(value, '$.steps'),
           json_extract(value, '$.dueAt'), json_extract(value, '$.audience'), json_extract(value, '$.askedBy'),
           json_extract(value, '$.askedAt')
         FROM json_each(?3)`,
      )
      .bind(item.id, app, rows),
    db
      .prepare(
        `INSERT INTO item_course_audience (member, item_id, course_id, asked_at)
         SELECT json_extract(value, '$[0]'), ?1, json_extract(value, '$[1]'), json_extract(value, '$[2]')
         FROM json_each(?2)`,
      )
      .bind(item.id, audience),
    db
      .prepare(
        `INSERT INTO item_course_learners (item_id, course_id, person_id, done, total, started_at, passed_at)
         SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
           json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]')
         FROM json_each(?2)`,
      )
      .bind(item.id, learners),
    db
      .prepare(
        `INSERT INTO item_course_sign_offs
           (item_id, course_id, question_id, learner_id, step_id, learner_name, signer_id, what, asked_at)
         SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
           json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]'),
           json_extract(value, '$[6]'), json_extract(value, '$[7]')
         FROM json_each(?2)`,
      )
      .bind(item.id, signOffs),
  ]);
  return noContent();
}

// Those of `?2` (a JSON list of item ids) still in the team `?3` they were moved to.
const STILL_IN = `SELECT id FROM items WHERE id IN (SELECT value FROM json_each(?2)) AND team_id = ?3`;

// The teams of the items' courses put anew: `everyone` and `organisation` ask the teams in the list. Only while an item
// is still in the team it was moved to.
const reask = (
  db: D1Database,
  itemIds: readonly string[],
  teamId: string,
  scopes: readonly string[],
) =>
  db
    .prepare(
      `INSERT OR IGNORE INTO item_course_audience (member, item_id, course_id, asked_at)
       SELECT t.value, c.item_id, c.course_id, c.asked_at FROM item_courses c JOIN json_each(?1) t
       WHERE c.item_id IN (${STILL_IN}) AND c.audience IN ('everyone', 'organisation')
         AND (c.audience = 'organisation' OR t.value = ?4)`,
    )
    .bind(JSON.stringify(scopes), JSON.stringify(itemIds), teamId, teamScope(teamId));

/** The statements, in the batch that moves items into `teamId`, that ask their courses of that team in place of the
 *  teams they reached before: its app pushes only when a course changes, and until then the old team, or every team of
 *  the old organisation, would keep them in the Inbox. The rest of the new organisation follows
 *  (`askNewOrganisation`). */
export const movedCourseStatements = (
  db: D1Database,
  itemIds: readonly string[],
  teamId: string,
): D1PreparedStatement[] => [
  db
    .prepare(
      `DELETE FROM item_course_audience WHERE member LIKE 't:%' AND item_id IN (
         SELECT id FROM items WHERE id IN (SELECT value FROM json_each(?1)) AND team_id = ?2)`,
    )
    .bind(JSON.stringify(itemIds), teamId),
  reask(db, itemIds, teamId, [teamScope(teamId)]),
];

/** The statement, in the batch that takes items (`ids`, a JSON list) out of a team into someone's own work, that asks
 *  their courses of no team: a personal item's `everyone` and `organisation` courses reach nobody, as its push says,
 *  though the item may still be shared with people of the team it left. */
export const personalCourseStatement = (db: D1Database, ids: string): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM item_course_audience
       WHERE item_id IN (SELECT id FROM items WHERE id IN (SELECT value FROM json_each(?1)) AND team_id IS NULL)
         AND member LIKE 't:%'`,
    )
    .bind(ids);

/** After that move, off its path: an `organisation` course is asked of every team of the new team's organisation.
 *  While accounts can't say which they are, only the new team is asked, until the item's next push. */
export async function askNewOrganisation(
  env: Env,
  itemIds: readonly string[],
  teamId: string,
  organisationTeams: OrganisationTeams = accountsOrganisationTeams(env),
): Promise<void> {
  const { results } = await env.INDEX_DB.prepare(
    `SELECT DISTINCT item_id FROM item_courses
     WHERE item_id IN (SELECT value FROM json_each(?)) AND audience = 'organisation'`,
  )
    .bind(JSON.stringify(itemIds))
    .all<{ item_id: string }>();
  if (results.length === 0) return;
  const teams = await organisationTeams({ teamId });
  if (teams && teams.length > 0)
    await reask(
      env.INDEX_DB,
      results.map((r) => r.item_id),
      teamId,
      teams.map(teamScope),
    ).run();
}

export type CourseRow = {
  app: App;
  item_id: string;
  item_title: string;
  item_team_id: string | null;
  course_id: string;
  title: string;
  steps: number;
  done: number;
  due_at: number | null;
  asked_by: string | null;
  asked_at: number;
};

// A course asked of The Organisation reaches past the item's own team only while the item is in one: archived,
// it is asked of nobody who cannot open the item, though its rows wait until it is moved out.
const ORGANISATION_ASKED = "(c.audience = 'organisation' AND i.team_id IS NOT NULL)";

/** The reader's open courses, newest `askedAt` first: those whose audience holds their id or one of their teams,
 *  that they have not passed, on an item in neither the Trash nor Archived that they reach (`reachable`, the whole-item reach over
 *  `i`, and `reachArgs` its arguments), or for `organisation` on any item of their organisation (the course lets
 *  them read its pages). One walk of item_course_audience_asked. */
export function coursesQuery(
  personId: string,
  teams: readonly string[],
  app: App | null,
  limit: number,
  reachable: string,
  reachArgs: readonly unknown[],
) {
  return {
    sql: `WITH mine AS (
        SELECT DISTINCT item_id, course_id FROM item_course_audience
        WHERE member IN (SELECT value FROM json_each(?)))
      SELECT c.app, c.item_id, i.title AS item_title, i.team_id AS item_team_id, c.course_id, c.title, c.steps,
        COALESCE(l.done, 0) AS done, c.due_at, c.asked_by, c.asked_at
      FROM mine m
      JOIN item_courses c ON c.item_id = m.item_id AND c.course_id = m.course_id
      JOIN items i ON i.id = c.item_id
      LEFT JOIN item_course_learners l
        ON l.item_id = c.item_id AND l.course_id = c.course_id AND l.person_id = ?
      WHERE i.trashed_at IS NULL AND i.archived_at IS NULL AND l.passed_at IS NULL ${app ? 'AND c.app = ?' : ''}
        AND (${ORGANISATION_ASKED} OR ${reachable})
      ORDER BY c.asked_at DESC, c.item_id, c.course_id LIMIT ?`,
    args: [
      JSON.stringify([personId, ...teams.map(teamScope)]),
      personId,
      ...(app ? [app] : []),
      ...reachArgs,
      limit,
    ],
  };
}

const askerOf = (text: string | null): InboxCourse['askedBy'] => {
  if (!text) return undefined;
  try {
    const a = JSON.parse(text) as { id?: unknown; name?: unknown } | null;
    return a && typeof a.id === 'string' && typeof a.name === 'string'
      ? { id: a.id, name: a.name }
      : undefined;
  } catch {
    return undefined;
  }
};

export const inboxCourseOf = (r: CourseRow): InboxCourse => {
  const askedBy = askerOf(r.asked_by);
  return {
    id: `${r.item_id}:${r.course_id}`,
    app: r.app,
    itemId: r.item_id,
    itemTitle: r.item_title,
    itemTeamId: r.item_team_id,
    courseId: r.course_id,
    title: r.title,
    steps: r.steps,
    done: r.done,
    ...(r.due_at !== null ? { dueAt: r.due_at } : {}),
    ...(askedBy ? { askedBy } : {}),
    askedAt: r.asked_at,
  };
};

export type SignOffRow = {
  app: App;
  item_id: string;
  item_title: string;
  item_team_id: string | null;
  course_id: string;
  course_title: string;
  step_id: string;
  question_id: string;
  learner_id: string;
  learner_name: string;
  what: string;
  asked_at: number;
};

/** The Sign-offs waiting on the reader as their signer, newest ask first: on an item in neither the Trash nor Archived that they reach
 *  (`reachable` over `i`, bound with `reachArgs`), or on any item for an `organisation` course (as `coursesQuery`).
 *  One walk of item_course_sign_offs_signer. */
export function signOffsQuery(
  personId: string,
  app: App | null,
  limit: number,
  reachable: string,
  reachArgs: readonly unknown[],
) {
  return {
    sql: `SELECT c.app, s.item_id, i.title AS item_title, i.team_id AS item_team_id, s.course_id,
        c.title AS course_title, s.step_id, s.question_id, s.learner_id, s.learner_name, s.what, s.asked_at
      FROM item_course_sign_offs s
      JOIN item_courses c ON c.item_id = s.item_id AND c.course_id = s.course_id
      JOIN items i ON i.id = s.item_id
      WHERE s.signer_id = ? AND i.trashed_at IS NULL AND i.archived_at IS NULL ${app ? 'AND c.app = ?' : ''}
        AND (${ORGANISATION_ASKED} OR ${reachable})
      ORDER BY s.asked_at DESC, s.item_id, s.course_id, s.question_id, s.learner_id LIMIT ?`,
    args: [personId, ...(app ? [app] : []), ...reachArgs, limit],
  };
}

export const inboxSignOffOf = (r: SignOffRow): InboxSignOff => ({
  id: `${r.item_id}:${r.course_id}:${r.question_id}:${r.learner_id}`,
  app: r.app,
  itemId: r.item_id,
  itemTitle: r.item_title,
  itemTeamId: r.item_team_id,
  courseId: r.course_id,
  courseTitle: r.course_title,
  stepId: r.step_id,
  questionId: r.question_id,
  learnerId: r.learner_id,
  learnerName: r.learner_name,
  what: r.what,
  askedAt: r.asked_at,
});
