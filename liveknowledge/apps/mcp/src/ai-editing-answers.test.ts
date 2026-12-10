import { describe, expect, it, vi } from 'vitest';
import { MCP_TOOL_VERBS, SERVER_INSTRUCTIONS } from '@liveknowledge/agent-verbs/mcp';
import type { KnowledgePageRead } from '@liveknowledge/api-schema';

// The wasm rasteriser does not load under Node; no knowledgebase tool draws.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import { connectTestClient } from './mcp-test-client';

// Answers follow AI Editing (docs/specs/030-knowledgebase/ai-editing.md "For agents"; Work Tracker 1625): where the
// knowledgebase lets this connection write a page directly, no answer tells the agent the change awaits review, and
// the next step names write_page; where it does not, suggest_edit, whose own answer says the suggestion waits. The
// api's `aiWrite` carries the setting (routes/ai-write-answer.test.ts proves each level's value); here, each level as
// the MCP hears it.

// What the api answers an Editor's agent under each level, for a never-verified page.
const LEVELS = [
  ['suggest', false],
  ['unverified', true],
  ['any', true],
] as const;

const PAGE: KnowledgePageRead = {
  tab: 'deploys',
  title: 'Deploys',
  rev: 3,
  markdown: 'On Tuesdays.',
  chars: 12,
  leftOut: 0,
  headings: [],
  trust: { state: 'never-verified', stale: false },
  backlinks: [],
  subpages: [],
};

async function connect(
  aiWrite: boolean | undefined,
  trust: 'never-verified' | 'off' = 'never-verified',
) {
  const client = await connectTestClient(async (request) => {
    const path = new URL(request.url).pathname.replace(/^\/api\/documents\/kb/, '');
    const flag = aiWrite === undefined ? {} : { aiWrite };
    if (path === '/pages' && request.method === 'POST')
      return Response.json(
        { page: { tab: 'new', title: 'Hotfixes', rev: 1 }, trust, ...flag },
        { status: 201 },
      );
    if (path.endsWith('/suggestions'))
      return Response.json(
        {
          suggestion: {
            id: 'sg_1',
            tab: 'deploys',
            title: 'Deploys',
            agent: 'a',
            reason: 'r',
            summary: 'r',
            kind: 'append',
            after: 'b',
            createdAt: 1,
          },
          pending: 1,
        },
        { status: 201 },
      );
    return Response.json({ page: { ...PAGE, ...flag } });
  });
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: { documentId: 'kb', ...args } });
    return result.structuredContent as Record<string, unknown> & { next: string };
  };
  return { call };
}

const NOT_REVIEW = /draft|review|pending|tell the user it is there/i;

describe.each(LEVELS)('AI Editing %s', (_level, aiWrite) => {
  it('create_page says the page is live, never a draft or awaiting review, and names the right next tool', async () => {
    const { call } = await connect(aiWrite);
    const out = await call('create_page', { title: 'Hotfixes', markdown: 'Any day.' });
    expect(out.verified).toBe('never-verified');
    expect(out.direct_write).toBe(aiWrite);
    expect(out.next).toContain('The page is live.');
    expect(out.next).toContain('verification status is never-verified');
    expect(out.next).not.toMatch(NOT_REVIEW);
    if (aiWrite) {
      expect(out.next).toContain('write_page changes it directly');
      expect(out.next).not.toContain('suggest_edit');
    } else {
      expect(out.next).toContain('suggest_edit proposes a change to it, for a person to accept');
      expect(out.next).not.toContain('write_page');
    }
  });

  it('read_page names write_page where it is allowed, suggest_edit only where it is not', async () => {
    const { call } = await connect(aiWrite);
    const out = await call('read_page', { page: 'deploys' });
    expect(out.direct_write).toBe(aiWrite);
    expect(out.next).toContain(
      aiWrite
        ? 'write_page changes this page directly'
        : 'suggest_edit proposes a change to this page',
    );
    expect(out.next).not.toContain(aiWrite ? 'suggest_edit' : 'write_page');
  });

  it('suggest_edit still says the suggestion waits for a person', async () => {
    const { call } = await connect(aiWrite);
    const out = await call('suggest_edit', { page: 'deploys', reason: 'r', new_text: 'More.' });
    expect(out.next).toContain('Nothing changed yet');
    expect(out.next).toContain('Tell the user it waits there');
  });
});

describe('the edges', () => {
  it('an api from before aiWrite reads as no direct write: suggest_edit, the safe side', async () => {
    const { call } = await connect(undefined);
    expect((await call('create_page', { title: 'T', markdown: 'x' })).direct_write).toBe(false);
    expect((await call('read_page', { page: 'deploys' })).next).toContain('suggest_edit');
  });

  it('verification off says the knowledgebase does not verify pages, and still no review', async () => {
    const { call } = await connect(true, 'off');
    const out = await call('create_page', { title: 'T', markdown: 'x' });
    expect(out.verified).toBe('off');
    expect(out.next).toContain('does not verify pages');
    expect(out.next).not.toMatch(NOT_REVIEW);
  });

  it('no description or instruction calls a never-verified page a draft', () => {
    const words = [SERVER_INSTRUCTIONS, ...MCP_TOOL_VERBS.map((v) => v.description)].join('\n');
    expect(words).not.toMatch(/\bdrafts?\b/i);
    const create = MCP_TOOL_VERBS.find((v) => v.mcp.tool === 'create_page')!.description;
    expect(create).toContain('write_page');
    expect(create).toContain('suggest_edit');
  });
});
