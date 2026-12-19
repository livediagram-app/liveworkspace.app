import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import type { CourseSummary } from '@liveknowledge/api-schema';
import { VerbRefusal, type Verb, type VerbContext } from '../define';
import { contextOf, DOC_A, fakeApi } from '../testing/fake-api';
import { assignCourse, courseNamed, peopleNamed, CourseAssignStopped } from '../knowledge/courses';
import { assign, courses } from './courses';

// Courses on the command line (docs/specs/030-knowledgebase/courses.md "Agents build, people answer"; Work Tracker
// 1872): `courses` lists them, `assign` sets who one is for, through the routes list_courses and assign_course call.

const base = `/documents/${DOC_A}`;
const summary = (id: string, title: string, over: Partial<CourseSummary> = {}): CourseSummary => ({
  id,
  title,
  state: 'open',
  audience: 'everyone',
  passMark: 80,
  steps: 3,
  counts: { assigned: 12, started: 4, passed: 2 },
  mine: { assigned: true, done: 0, total: 3 },
  updatedAt: 1,
  ...over,
});
const LISTED = [
  summary('c_onb', 'Onboarding', {
    audience: 'people',
    counts: { assigned: 1, started: 1, passed: 0 },
  }),
  summary('c_sec', 'Security Basics', { state: 'draft', dueAt: Date.UTC(2026, 11, 31) }),
];
const CANDIDATES = [
  { id: 'u_bo', name: 'Bo Chen' },
  { id: 'u_zoe', name: 'Zoe Park' },
  { id: 'u_sam', name: 'Sam Lee' },
];

function setup(chosenNow: string[] = ['u_bo']) {
  const sent: string[] = [];
  let people = chosenNow;
  let audience: CourseSummary['audience'] = 'people';
  const answer = () => ({
    course: {
      ...LISTED[0],
      audience,
      people,
      counts: { assigned: people.length, started: 1, passed: 0 },
    },
    steps: [],
    questions: [],
    builds: true,
    candidates: CANDIDATES,
  });
  const api = fakeApi({
    [base]: { document: { id: DOC_A, name: 'Handbook' } },
    [`${base}/courses`]: () => Response.json({ courses: LISTED, builds: true, max: 50 }),
    [`${base}/courses/c_onb`]: async (request: Request) => {
      const url = new URL(request.url);
      if (request.method === 'PUT') {
        const body = await request.text();
        sent.push(`PUT ${body}`);
        const parsed = JSON.parse(body) as {
          audience: CourseSummary['audience'];
          people?: string[];
        };
        audience = parsed.audience;
        people = parsed.people ?? [];
      } else sent.push(`GET ${url.search}`);
      return Response.json(answer());
    },
  });
  return { ctx: contextOf(api, [], []) as unknown as VerbContext, sent };
}

const run = <I extends z.ZodObject, O extends z.ZodType>(
  verb: Verb<I, O>,
  ctx: VerbContext,
  input: z.infer<I>,
) => verb.run!(ctx, input);

describe('courses', () => {
  it('lists each course, Draft or Open, who it is for and its counts', async () => {
    const { ctx } = setup();
    const out = await run(courses, ctx, { doc: DOC_A });
    expect(courses.text!(out)).toEqual([
      'Onboarding (c_onb) · Open · Chosen People · 1 assigned, 1 started, 0 passed',
      'Security Basics (c_sec) · Draft · Everyone in the Team · 12 assigned, 4 started, 2 passed · due 2026-12-31',
    ]);
    expect(courses.quiet!(out)).toEqual(['c_onb', 'c_sec']);
    expect(courses.text!({ courses: [] })).toEqual(['no courses']);
  });
});

describe('assign', () => {
  it('chooses people by name, the whole list', async () => {
    const { ctx, sent } = setup();
    const out = await run(assign, ctx, {
      doc: DOC_A,
      course: 'onboarding',
      people: 'zoe park, u_sam',
    });
    expect(sent).toEqual(['GET ?as=build', 'PUT {"audience":"people","people":["u_zoe","u_sam"]}']);
    expect(assign.text!(out)).toEqual([
      '~ Onboarding (c_onb) · Open · Chosen People · 2 assigned, 1 started, 0 passed',
      'for Zoe Park, Sam Lee',
    ]);
    expect(assign.quiet!(out)).toEqual(['u_zoe', 'u_sam']);
  });

  it('adds and takes off people from the list as it stands', async () => {
    const { ctx, sent } = setup(['u_bo', 'u_zoe']);
    await run(assign, ctx, { doc: DOC_A, course: 'c_onb', add: 'Sam Lee', remove: 'Bo Chen' });
    expect(sent.at(-1)).toBe('PUT {"audience":"people","people":["u_zoe","u_sam"]}');
  });

  it('sets the whole team without reading anyone', async () => {
    const { ctx, sent } = setup();
    const out = await run(assign, ctx, { doc: DOC_A, course: 'Onboarding', everyone: true });
    expect(sent).toEqual(['PUT {"audience":"everyone"}']);
    expect(assign.quiet!(out)).toEqual(['everyone']);
    expect(assign.text!(out)).toEqual([
      '~ Onboarding (c_onb) · Open · Everyone in the Team · 0 assigned, 1 started, 0 passed',
    ]);
  });

  it('refuses in words: two audiences, nobody named, a name nobody has, nobody left', async () => {
    const { ctx, sent } = setup();
    const refusal = async (input: z.infer<typeof assign.input>) => {
      try {
        await run(assign, ctx, input);
      } catch (error) {
        expect(error).toBeInstanceOf(VerbRefusal);
        return (error as Error).message;
      }
      throw new Error('not refused');
    };
    expect(await refusal({ doc: DOC_A, course: 'c_onb', everyone: true, organisation: true })).toBe(
      'assign takes one of --everyone, --organisation or --people',
    );
    expect(await refusal({ doc: DOC_A, course: 'c_onb' })).toMatch(/^Say who it is for/);
    expect(await refusal({ doc: DOC_A, course: 'c_onb', everyone: true, add: 'Bo Chen' })).toMatch(
      /^Everyone in the Team names nobody/,
    );
    expect(await refusal({ doc: DOC_A, course: 'c_onb', add: 'Quentin' })).toBe(
      'Nobody here is called "Quentin". People who can be chosen: Bo Chen (u_bo), Zoe Park (u_zoe), Sam Lee (u_sam).',
    );
    expect(await refusal({ doc: DOC_A, course: 'c_onb', remove: 'Bo Chen' })).toMatch(
      /^That leaves nobody/,
    );
    expect(await refusal({ doc: DOC_A, course: 'Nope', add: 'Bo Chen' })).toMatch(
      /^No course is called "Nope"\. Courses here: "Onboarding" \(c_onb\)/,
    );
    expect(sent.filter((s) => s.startsWith('PUT'))).toEqual([]);
  });
});

describe('courseNamed and peopleNamed', () => {
  it('refuse a title or a name two share, and say when there is nothing to name', () => {
    const twins = [summary('a', 'Twin'), summary('b', 'twin')];
    expect(() => courseNamed(twins, 'TWIN')).toThrow(/^2 courses are called "TWIN"/);
    expect(() => courseNamed([], 'x')).toThrow('This knowledgebase has no courses yet.');
    const same = [
      { id: 'a', name: 'Alex' },
      { id: 'b', name: 'alex' },
    ];
    expect(() => peopleNamed(same, ['Alex'])).toThrow(CourseAssignStopped);
    expect(() => peopleNamed(same, ['Alex'])).toThrow(/^2 people are called "Alex"/);
    expect(() => peopleNamed([], ['Alex'])).toThrow(/Nobody can be chosen yet/);
    expect(peopleNamed(same, ['b', 'b'])).toEqual(['b']);
  });
});

describe('assignCourse', () => {
  /** An api answering the list, the builder's read and the change, from what each is given. */
  const apiOf = (built: object, changed: object) => {
    const calls: string[] = [];
    return {
      calls,
      api: {
        json: async <T>(path: string, init?: RequestInit): Promise<T> => {
          calls.push(
            `${init?.method ?? 'GET'} ${path}${typeof init?.body === 'string' ? ` ${init.body}` : ''}`,
          );
          if (path.endsWith('/courses')) return { courses: LISTED } as T;
          return (init?.method === 'PUT' ? changed : built) as T;
        },
      },
    };
  };

  it('starts Chosen People from nobody when the course was for everyone, and says Someone for a name the answer lacks', async () => {
    const { api, calls } = apiOf(
      { course: { ...LISTED[1], audience: 'everyone' }, candidates: CANDIDATES },
      { course: { ...LISTED[1], audience: 'people', people: ['u_bo'] } },
    );
    const out = await assignCourse(api, DOC_A, 'c_sec', { add: ['u_bo'] });
    expect(calls.at(-1)).toBe(`PUT ${base}/courses/c_sec {"audience":"people","people":["u_bo"]}`);
    expect(out.people).toEqual([{ id: 'u_bo', name: 'Someone' }]);
  });

  it('sets The Whole Organisation, naming nobody', async () => {
    const { api } = apiOf({}, { course: { ...LISTED[1], audience: 'organisation' } });
    const out = await assignCourse(api, DOC_A, 'Security Basics', { audience: 'organisation' });
    expect(out).toMatchObject({ course: { audience: 'organisation' }, people: [] });
  });

  it('lets the api’s own refusal through untouched', async () => {
    const api = fakeApi({
      [base]: { document: { id: DOC_A, name: 'Handbook' } },
      [`${base}/courses`]: () =>
        Response.json({ error: 'forbidden', message: 'Not yours.' }, { status: 403 }),
    });
    const ctx = contextOf(api, [], []) as unknown as VerbContext;
    const error = await run(assign, ctx, { doc: DOC_A, course: 'c_onb', organisation: true }).catch(
      (e: unknown) => e,
    );
    expect(error).not.toBeInstanceOf(VerbRefusal);
    expect(error).toBeInstanceOf(Error);
  });
});

it('takes no one outside the people who can be chosen', async () => {
  const api = {
    json: async <T>(path: string): Promise<T> =>
      (path.endsWith('/courses')
        ? { courses: LISTED }
        : { course: { ...LISTED[0], audience: 'people' } }) as T,
  };
  await expect(assignCourse(api, DOC_A, 'c_onb', { people: ['u_stranger'] })).rejects.toThrow(
    /Nobody can be chosen yet/,
  );
});

it('replaces the list with the people named alone', async () => {
  const api = {
    json: async <T>(path: string, init?: RequestInit): Promise<T> =>
      (path.endsWith('/courses')
        ? { courses: LISTED }
        : init?.method === 'PUT'
          ? {
              course: {
                ...LISTED[0],
                people: (JSON.parse(init.body as string) as { people: string[] }).people,
              },
              candidates: CANDIDATES,
            }
          : { course: { ...LISTED[0], people: ['u_bo'] }, candidates: CANDIDATES }) as T,
  };
  const out = await assignCourse(api, DOC_A, 'c_onb', { people: ['Sam Lee'] });
  expect(out.people).toEqual([{ id: 'u_sam', name: 'Sam Lee' }]);
});
