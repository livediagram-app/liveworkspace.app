import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { MCP_TOOL_VERBS } from '@liveknowledge/agent-verbs/mcp';
import type { CourseSummary } from '@liveknowledge/api-schema';

// The wasm rasteriser does not load under Node; no course tool draws.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import { connectTestClient } from './mcp-test-client';

// The course tools end to end through a real MCP client and server (docs/specs/030-knowledgebase/courses.md "Agents
// build, people answer"; Work Tracker 1872): list_courses, and assign_course choosing people by name, adding and
// taking off, and saying in words whom it cannot name.

const COURSE: CourseSummary = {
  id: 'c_onb',
  title: 'Onboarding',
  state: 'open',
  audience: 'people',
  passMark: 80,
  steps: 3,
  counts: { assigned: 1, started: 0, passed: 0 },
  mine: { assigned: false, done: 0, total: 3 },
  updatedAt: 1,
};
const CANDIDATES = [
  { id: 'u_bo', name: 'Bo Chen' },
  { id: 'u_zoe', name: 'Zoe Park' },
];

async function connect(courses: CourseSummary[] = [COURSE]) {
  const sent: string[] = [];
  let people = ['u_bo'];
  const client = await connectTestClient(async (request) => {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/documents\/kb/, '');
    const text = await request.text();
    sent.push(`${request.method} ${path}${url.search}${text ? ` ${text}` : ''}`);
    if (path === '/courses') return Response.json({ courses, builds: true, max: 50 });
    if (request.method === 'PUT') {
      const body = JSON.parse(text) as { audience: string; people?: string[] };
      if (body.audience === 'everyone')
        return Response.json(
          { error: 'audience_not_allowed', message: 'Everyone in the Team needs an admin.' },
          { status: 403 },
        );
      people = body.people ?? [];
    }
    return Response.json({
      course: { ...COURSE, people, counts: { ...COURSE.counts, assigned: people.length } },
      steps: [],
      questions: [],
      builds: true,
      candidates: CANDIDATES,
    });
  });
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: { documentId: 'kb', ...args } });
    const out = (result.structuredContent ?? {}) as Record<string, unknown>;
    if (!result.isError) {
      const verb = MCP_TOOL_VERBS.find((v) => v.mcp.tool === name)!;
      z.strictObject(verb.mcpShapes.output).parse(out);
    }
    const [first] = result.content as { type: string; text: string }[];
    return { out, text: first?.text ?? '', isError: result.isError === true };
  };
  return { sent, call };
}

describe('list_courses', () => {
  it('lists each course with who it is for and its counts, in one request', async () => {
    const { call, sent } = await connect();
    const { out } = await call('list_courses', {});
    expect(sent).toEqual(['GET /courses']);
    expect(out).toMatchObject({
      count: 1,
      courses: [{ id: 'c_onb', title: 'Onboarding', audience: 'people', assigned: 1 }],
    });
    expect(out.next).toContain('assign_course');
    const none = await connect([]);
    expect((await none.call('list_courses', {})).out.next).toContain('No courses yet');
  });
});

describe('assign_course', () => {
  it('chooses people by name, and adds and takes off from the list as it stands', async () => {
    const { call, sent } = await connect();
    const { out, isError } = await call('assign_course', {
      course: 'Onboarding',
      add: ['zoe park'],
      remove: ['u_bo'],
    });
    expect(isError).toBe(false);
    expect(sent).toEqual([
      'GET /courses',
      'GET /courses/c_onb?as=build',
      'PUT /courses/c_onb {"audience":"people","people":["u_zoe"]}',
    ]);
    expect(out).toMatchObject({
      course: { assigned: 1 },
      people: [{ id: 'u_zoe', name: 'Zoe Park' }],
    });
  });

  it('answers a name nobody has in words, changing nothing', async () => {
    const { call, sent } = await connect();
    const { text, isError } = await call('assign_course', { course: 'c_onb', people: ['Quentin'] });
    expect(isError).toBe(true);
    expect(text).toContain(
      'Nobody here is called "Quentin". People who can be chosen: Bo Chen (u_bo)',
    );
    expect(text).toContain('No change was made.');
    expect(sent.some((s) => s.startsWith('PUT'))).toBe(false);
  });

  it('passes the api’s refusal of the whole team on in its words', async () => {
    const { call } = await connect();
    const { text, isError } = await call('assign_course', {
      course: 'c_onb',
      audience: 'everyone',
    });
    expect(isError).toBe(true);
    expect(text).toContain('Everyone in the Team needs an admin.');
  });
});
