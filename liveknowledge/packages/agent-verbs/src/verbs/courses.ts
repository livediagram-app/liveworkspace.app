// Courses on the command line (docs/specs/030-knowledgebase/courses.md "Agents build, people answer"; Work Tracker
// 1872): `courses` lists the knowledgebase's courses, `assign` sets who one is for: --everyone, --organisation, or
// Chosen People with --people (the whole list), --add and --remove, by name or account id. The CLI's form of
// list_courses and assign_course, through the same shared calls (knowledge/courses.ts).
import { z } from 'zod';
import type { CourseAudience } from '@liveknowledge/api-schema';
import { defineVerb, VerbRefusal, type Verb } from '../define';
import {
  AUDIENCE_WORDS,
  CourseAssignStopped,
  assignCourse,
  courseRowOf,
  listCourses,
  type CourseRow,
} from '../knowledge';
import { knowledgebaseOf } from './knowledge';

const docArg = z.string().describe('The knowledgebase: a name, id prefix or liveknowledge URL');

const ASSIGN_HINT =
  'liveknowledge assign <kb> <course> (--everyone | --organisation | --people <names> | --add <names> --remove <names>)';

/** A comma separated list of names as given on the command line. */
const namesOf = (text: string | undefined): string[] =>
  (text ?? '')
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

const row = z.object({
  id: z.string(),
  title: z.string(),
  state: z.enum(['draft', 'open']),
  audience: z.enum(['everyone', 'people', 'organisation']),
  steps: z.number(),
  dueAt: z.number().optional(),
  assigned: z.number(),
  started: z.number(),
  passed: z.number(),
});

const day = (at: number) => new Date(at).toISOString().slice(0, 10);

/** One course on a line: its title, id, state, who it is for and its counts. */
export const courseLine = (c: CourseRow): string =>
  [
    `${c.title} (${c.id})`,
    c.state === 'open' ? 'Open' : 'Draft',
    AUDIENCE_WORDS[c.audience],
    `${c.assigned} assigned, ${c.started} started, ${c.passed} passed`,
    ...(c.dueAt ? [`due ${day(c.dueAt)}`] : []),
  ].join(' · ');

export const courses = defineVerb({
  id: 'courses',
  summary: 'List the courses and who each is for',
  description:
    'Prints the knowledgebase’s courses, the connection’s own first: each one’s title and id, Draft or Open, who it is for (Everyone in the Team, Chosen People or The Whole Organisation), how many it is for, have started and have passed, and its due date. An Editor’s connection sees Drafts too.',
  behaviour: 'read',
  input: z.object({ doc: docArg }),
  output: z.object({ courses: z.array(row) }),
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    return { courses: (await listCourses(ctx.api, id)).courses.map(courseRowOf) };
  },
  text: ({ courses: rows }) => (rows.length === 0 ? ['no courses'] : rows.map(courseLine)),
  quiet: ({ courses: rows }) => rows.map((c) => c.id),
  cli: {
    positionals: ['doc'],
    examples: ['liveknowledge courses Handbook', 'liveknowledge courses Handbook --json'],
    prints: 'each course, Draft or Open, who it is for and its counts',
  },
});

/** The one audience the flags ask for, or none when only people are named. */
function audienceOf(input: {
  everyone?: boolean | undefined;
  organisation?: boolean | undefined;
  people?: string | undefined;
}): CourseAudience | undefined {
  const asked = [input.everyone, input.organisation, input.people !== undefined].filter(Boolean);
  if (asked.length > 1)
    throw new VerbRefusal({
      status: 400,
      code: 'usage',
      message: 'assign takes one of --everyone, --organisation or --people',
      hint: ASSIGN_HINT,
    });
  if (input.everyone) return 'everyone';
  if (input.organisation) return 'organisation';
  return input.people !== undefined ? 'people' : undefined;
}

export const assign = defineVerb({
  id: 'assign',
  summary: 'Choose who a course is for',
  description:
    'Sets who a course is for: --everyone (Everyone in the Team), --organisation (The Whole Organisation), or Chosen People: --people the whole list, --add and --remove to change it as it stands, each comma separated names (as the team knows them, ignoring case) or account ids. Someone taken off keeps their answers. Everyone and The Organisation need an admin in person, so a token is refused them; Chosen People needs an Editor’s connection with the write scope.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    course: z.string().describe('The course: its id, or its title when one course alone has it'),
    everyone: z.boolean().optional().describe('For Everyone in the Team'),
    organisation: z.boolean().optional().describe('For The Whole Organisation'),
    people: z
      .string()
      .optional()
      .describe('Chosen People, the whole list: names or ids, comma separated'),
    add: z.string().optional().describe('Chosen People to add: names or ids, comma separated'),
    remove: z
      .string()
      .optional()
      .describe('Chosen People to take off: names or ids, comma separated'),
  }),
  output: z.object({
    course: row,
    people: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  run: async (ctx, input) => {
    const audience = audienceOf(input);
    const id = await knowledgebaseOf(ctx, input.doc);
    try {
      return await assignCourse(ctx.api, id, input.course, {
        ...(audience ? { audience } : {}),
        people: namesOf(input.people),
        add: namesOf(input.add),
        remove: namesOf(input.remove),
      });
    } catch (error) {
      if (!(error instanceof CourseAssignStopped)) throw error;
      throw new VerbRefusal({
        status: 400,
        code: 'assign_refused',
        message: error.message,
        hint: ASSIGN_HINT,
      });
    }
  },
  text: ({ course, people }) => [
    `~ ${courseLine(course)}`,
    ...(people.length ? [`for ${people.map((p) => p.name).join(', ')}`] : []),
  ],
  quiet: ({ course, people }) => (people.length ? people.map((p) => p.id) : [course.audience]),
  cli: {
    positionals: ['doc', 'course'],
    examples: [
      'liveknowledge assign Handbook Onboarding --people "Bo Chen,Zoe Park"',
      'liveknowledge assign Handbook Onboarding --add "Sam Lee" --remove "Bo Chen"',
    ],
    prints: 'the course, who it is for now, and the people chosen',
  },
});

export const courseVerbs: readonly Verb[] = [courses, assign] as Verb[];
