// A team's or an organisation's Courses tab (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Courses in
// a space"; one-explorer.md "A space's Courses tab"):
//
//   GET /space-courses?team=<id>           the open courses of the team's live knowledgebases
//   GET /space-courses?organisation=<id>   the courses its teams' knowledgebases ask of The Organisation
//   GET /space-courses?own=1               the open courses of the knowledgebases in the reader's own space
//     → {courses, admin, name}
//
// Read from the rows `PUT /app/items/:id/courses` keeps (courses.ts). Who is in the space, and whether the reader runs
// it, is asked of accounts each time (accounts-access.ts `accountsSpaceMembers`), never a token: someone not in it now
// reads nothing (404), and a team's member sees the courses it asks of them while its admins see every one, each with
// the space's progress. Two bounded statements in one batch: the courses with the reader's own row, then, for an admin,
// the learners counted per course (and per team on an organisation's) among the space's people.

import {
  SPACE_COURSES_MAX,
  spaceCourseCounts,
  type CourseAudience,
  type SpaceCourse,
  type SpaceCourseCounts,
  type SpaceCourses,
  isApp,
  type App,
} from '@liveworkspace/index-client';
import { accountsSpaceMembers, type SpaceMembers } from './accounts-access';
import { ownLiveScopes, ownSpaceOf, personalScope, teamScope } from './auth';
import { isId } from './codec';
import type { PersonContext } from './context';
import { badRequest, fail, json, notFound } from './http';

// The organisation ids accounts mints (accounts organisations/shared.ts isOrganisationId).
const ORGANISATION_ID = /^[A-Za-z0-9_-]{1,80}$/;

type CourseRow = {
  item_id: string;
  item_title: string;
  app: string;
  course_id: string;
  title: string;
  description: string | null;
  steps: number;
  due_at: number | null;
  audience: CourseAudience;
  people: number;
  named: number;
  done: number | null;
  total: number | null;
  started_at: number | null;
  passed_at: number | null;
};

type CountRow = {
  item_id: string;
  course_id: string;
  team?: string;
  started: number;
  passed: number;
};

const key = (item: string, course: string) => `${item}\u0000${course}`;

/** The space's courses: every one of a team's, or an organisation's asked of The Organisation. */
function coursesQuery(person: string, scopes: readonly string[], organisationOnly: boolean) {
  return {
    sql: `SELECT c.item_id, i.title AS item_title, c.app, c.course_id, c.title, c.description, c.steps, c.due_at,
        c.audience,
        (SELECT COUNT(*) FROM item_course_audience a
          WHERE a.item_id = c.item_id AND a.course_id = c.course_id AND a.member NOT LIKE 't:%') AS people,
        EXISTS (SELECT 1 FROM item_course_audience a
          WHERE a.item_id = c.item_id AND a.course_id = c.course_id AND a.member = ?1) AS named,
        l.done, l.total, l.started_at, l.passed_at
      FROM items i
      JOIN item_courses c ON c.item_id = i.id
      LEFT JOIN item_course_learners l
        ON l.item_id = c.item_id AND l.course_id = c.course_id AND l.person_id = ?1
      WHERE i.scope IN (SELECT value FROM json_each(?2)) AND i.trashed_at IS NULL
        ${organisationOnly ? "AND c.audience = 'organisation'" : ''}
      -- The reader's own first (not passed, then passed), then the rest, each by due date then title: the order the
      -- tab shows, so the limit only ever drops from the end, never a course of theirs for another's.
      ORDER BY (c.audience <> 'people' OR named) DESC, (l.passed_at IS NULL) DESC, c.due_at IS NULL, c.due_at,
        c.title, c.item_id, c.course_id
      LIMIT ${SPACE_COURSES_MAX * 2}`,
    args: [person, JSON.stringify(scopes)],
  };
}

/** The learners of the chosen courses among the space's people, per course (and per team, given one per person). A
 *  `people` course counts the people it names; any other, those in the space. */
function countsQuery(
  courses: readonly [string, string][],
  people: readonly [string, string | null][],
) {
  const perTeam = people.some(([, team]) => team !== null);
  return {
    sql: `WITH sel AS (
        SELECT json_extract(value, '$[0]') AS item_id, json_extract(value, '$[1]') AS course_id FROM json_each(?1)),
      p AS (
        SELECT json_extract(value, '$[0]') AS person, json_extract(value, '$[1]') AS team FROM json_each(?2))
      SELECT l.item_id, l.course_id${perTeam ? ', p.team' : ''}, COUNT(*) AS started,
        SUM(l.passed_at IS NOT NULL) AS passed
      FROM sel
      JOIN item_courses c ON c.item_id = sel.item_id AND c.course_id = sel.course_id
      JOIN item_course_learners l ON l.item_id = c.item_id AND l.course_id = c.course_id
      ${perTeam ? 'JOIN p ON p.person = l.person_id' : ''}
      WHERE ${
        perTeam
          ? '1'
          : `(c.audience = 'people' AND EXISTS (SELECT 1 FROM item_course_audience a
              WHERE a.item_id = l.item_id AND a.course_id = l.course_id AND a.member = l.person_id))
            OR (c.audience <> 'people' AND l.person_id IN (SELECT person FROM p))`
      }
      GROUP BY l.item_id, l.course_id${perTeam ? ', p.team' : ''}`,
    args: [JSON.stringify(courses), JSON.stringify(people)],
  };
}

/** GET /space-courses. */
export async function handleSpaceCourses(
  ctx: PersonContext,
  members: SpaceMembers = accountsSpaceMembers(ctx.env),
  now = Date.now(),
): Promise<Response> {
  if (ctx.request.method !== 'GET' || ctx.segments.length !== 1) return notFound();
  const { person } = ctx;
  // A person's own reading: never an app, the Drive mirror or the export acting for them, never a guest.
  if (person.kind !== 'account' || person.app || person.drive || person.export) return notFound();
  const params = new URL(ctx.request.url).searchParams;
  const teamId = params.get('team');
  const organisationId = params.get('organisation');
  const own = params.get('own') === '1';
  let space: { team: string } | { organisation: string };
  if (own) {
    if (teamId !== null || organisationId !== null) return badRequest('invalid_team');
    space = { team: ownSpaceOf(person) };
  } else if (teamId !== null) {
    if (!isId(teamId)) return badRequest('invalid_team');
    space = { team: teamId };
  } else if (organisationId !== null) {
    if (!ORGANISATION_ID.test(organisationId)) return badRequest('invalid_organisation');
    space = { organisation: organisationId };
  } else return badRequest('invalid_team');

  let found = await members(person.id, space);
  let scopes: string[] | null = own ? ownLiveScopes(person) : null;
  // In the old form accounts may hold no record of their space: it is theirs alone. One they are out of isn't theirs, and
  // what is left is what was never in it.
  if (own && (found === 'not_found' || (found === null && !person.own))) {
    found = { admin: true, teams: [{ id: '', name: '', members: [person.id] }] };
    scopes = [personalScope(person.id)];
  }
  if (found === 'not_found') return notFound();
  if (found === null) return fail(503, 'space_courses_unavailable');
  const { admin, teams } = found;
  if (teams.length === 0) return notFound();
  const organisation = 'organisation' in space;
  const everyone = new Set(teams.flatMap((t) => t.members));
  const mineToo = everyone.has(person.id);

  const db = ctx.env.INDEX_DB;
  const q = coursesQuery(person.id, scopes ?? teams.map((t) => teamScope(t.id)), organisation);
  const rows = (
    await db
      .prepare(q.sql)
      .bind(...q.args)
      .all<CourseRow>()
  ).results;

  // A team's member sees what it asks of them (everyone in it, The Organisation, or them by name); its admins see all.
  // An organisation's courses ask every one of its people.
  const theirs = (r: CourseRow) => (r.audience === 'people' ? r.named === 1 : mineToo);
  const shown = rows.filter((r) => isApp(r.app) && (admin || theirs(r)));

  // Theirs not yet passed first, soonest due; then the rest by due date; then by title.
  const rank = (r: CourseRow) => (theirs(r) ? (r.passed_at === null ? 0 : 1) : 2);
  shown.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.due_at ?? Infinity) - (b.due_at ?? Infinity) ||
      a.title.localeCompare(b.title),
  );
  const chosen = shown.slice(0, SPACE_COURSES_MAX);

  // The space's progress, its admins only: one count over its people, and an organisation's per team.
  const counted = new Map<string, { started: number; passed: number }>();
  const byTeam = new Map<string, Map<string, { started: number; passed: number }>>();
  if (admin && chosen.length > 0) {
    const pairs = chosen.map((r) => [r.item_id, r.course_id] as [string, string]);
    const total = countsQuery(
      pairs,
      [...everyone].map((id) => [id, null]),
    );
    const statements = [db.prepare(total.sql).bind(...total.args)];
    if (organisation) {
      const split = countsQuery(
        pairs,
        teams.flatMap((t) => t.members.map((id) => [id, t.id] as [string, string])),
      );
      statements.push(db.prepare(split.sql).bind(...split.args));
    }
    const [all, teamRows] = await db.batch<CountRow>(statements);
    for (const r of all!.results) counted.set(key(r.item_id, r.course_id), r);
    for (const r of teamRows?.results ?? []) {
      const k = key(r.item_id, r.course_id);
      const held = byTeam.get(k) ?? new Map();
      held.set(r.team!, r);
      byTeam.set(k, held);
    }
  }

  const courses = chosen.map((r): SpaceCourse => {
    const k = key(r.item_id, r.course_id);
    const dueAt = r.due_at ?? undefined;
    const countOf = (assigned: number, c: { started: number; passed: number } | undefined) =>
      spaceCourseCounts(assigned, c?.started ?? 0, c?.passed ?? 0, dueAt, now);
    const counts: SpaceCourseCounts | undefined = admin
      ? countOf(r.audience === 'people' ? r.people : everyone.size, counted.get(k))
      : undefined;
    return {
      item: { id: r.item_id, title: r.item_title, app: r.app as App },
      course: r.course_id,
      title: r.title,
      ...(r.description ? { description: r.description } : {}),
      steps: r.steps,
      ...(dueAt !== undefined ? { dueAt } : {}),
      audience: r.audience,
      // How many it names is the admins' to know, as the counts are.
      ...(admin && r.audience === 'people' ? { people: r.people } : {}),
      ...(theirs(r)
        ? {
            mine: {
              done: r.done ?? 0,
              total: r.total ?? r.steps,
              ...(r.started_at !== null ? { startedAt: r.started_at } : {}),
              ...(r.passed_at !== null ? { passedAt: r.passed_at } : {}),
            },
          }
        : {}),
      ...(counts ? { counts } : {}),
      ...(admin && organisation
        ? {
            teams: teams.map((t) => ({
              id: t.id,
              name: t.name,
              ...countOf(t.members.length, byTeam.get(k)?.get(t.id)),
            })),
          }
        : {}),
    };
  });

  const name = organisation || own ? '' : teams[0]!.name;
  return json({ courses, admin, name } satisfies SpaceCourses);
}
