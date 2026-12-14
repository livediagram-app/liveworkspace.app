import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { MCP_TOOL_VERBS } from '@liveknowledge/agent-verbs/mcp';
import type { TrashedPage } from '@liveknowledge/api-schema';

// The wasm rasteriser does not load under Node; no knowledgebase tool draws.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import { connectTestClient } from './mcp-test-client';
import { movedWords } from './page-trash-tools';

// The page Trash for agents (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash", "Agents";
// Work Tracker 1626): trash_page, list_page_trash and restore_page, each through the api's own Trash doors, and no
// tool that removes a page for good. The api's role gates are routes/page-trash-routes.test.ts's.

const NOW = Date.UTC(2026, 11, 7);
const DAY = 86_400_000;

const TRASH: TrashedPage[] = [
  {
    id: 'deploys',
    name: 'Deploys',
    trashedAt: NOW - 2 * DAY,
    trashedBy: 'Coding Agent',
    subpages: [{ id: 'rollbacks', name: 'Rollbacks' }],
  },
  { id: 'n1', name: 'Notes', trashedAt: NOW - 5 * DAY, trashedBy: null, subpages: [] },
  { id: 'n2', name: 'Notes', trashedAt: NOW - 6 * DAY, trashedBy: 'Ana', subpages: [] },
];

type Sent = { method: string; path: string };

async function connect(answers: Record<string, () => Response> = {}, trash = TRASH) {
  const sent: Sent[] = [];
  const client = await connectTestClient(async (request) => {
    const path = new URL(request.url).pathname.replace(/^\/api\/documents\/kb/, '');
    sent.push({ method: request.method, path });
    const given = answers[`${request.method} ${path}`];
    if (given) return given();
    if (path === '/trash' && request.method === 'GET') return Response.json({ pages: trash });
    if (path.endsWith('/restore'))
      return Response.json({ restored: ['deploys', 'rollbacks'], topLevel: false });
    if (path.startsWith('/trash/') && request.method === 'POST')
      return Response.json({
        page: 'deploys',
        title: 'Deploys',
        trashed: ['deploys', 'rollbacks', 'steps'],
        subpages: 2,
      });
    return Response.json({ error: 'not_found' }, { status: 404 });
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

describe('trash_page', () => {
  it('moves the page and its subpages in one request, by title, and says how many and how to undo', async () => {
    const { call, sent } = await connect();
    const { out } = await call('trash_page', { page: 'Deploys' });
    expect(sent).toEqual([{ method: 'POST', path: '/trash/Deploys' }]);
    expect(out).toMatchObject({
      page: 'deploys',
      title: 'Deploys',
      trashed: ['deploys', 'rollbacks', 'steps'],
      subpages: 2,
      restorableForDays: 30,
    });
    expect(out.next).toContain('Moved "Deploys" and 2 subpages to the Trash.');
    expect(out.next).toContain('restore_page with page "deploys"');
  });

  it.each([
    [409, 'page_ambiguous', '2 pages are titled "Notes": name one by its id (n1, n2).'],
    [409, 'page_unknown', 'No page "Nope" in this knowledgebase.'],
    [409, 'page_locked', '"Rollbacks" is locked: a person unlocks a page before it is deleted.'],
  ])('answers a %i %s in the api’s words, never guessing', async (status, error, message) => {
    const { call } = await connect({
      'POST /trash/Notes': () => Response.json({ error, message }, { status }),
    });
    const { isError, text } = await call('trash_page', { page: 'Notes' });
    expect(isError).toBe(true);
    expect(text).toContain(message);
  });

  it('says a lone page, and one subpage, in words', () => {
    expect(movedWords('Holidays', 0)).toBe('Moved "Holidays" to the Trash.');
    expect(movedWords('Deploys', 1)).toBe('Moved "Deploys" and 1 subpage to the Trash.');
  });
});

describe('list_page_trash', () => {
  it('lists each row with its subpages, who, when and the days left', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    try {
      const { call, sent } = await connect();
      const { out } = await call('list_page_trash', {});
      expect(sent).toEqual([{ method: 'GET', path: '/trash' }]);
      expect(out.count).toBe(3);
      expect((out.pages as unknown[])[0]).toEqual({
        page: 'deploys',
        title: 'Deploys',
        subpages: [{ page: 'rollbacks', title: 'Rollbacks' }],
        deletedBy: 'Coding Agent',
        deletedAt: new Date(NOW - 2 * DAY).toISOString(),
        daysLeft: 28,
      });
      expect(out.next).toContain('restore_page');
    } finally {
      vi.useRealTimers();
    }
  });

  it('says when the Trash is empty', async () => {
    const { call } = await connect({}, []);
    const { out } = await call('list_page_trash', {});
    expect(out).toMatchObject({ count: 0, pages: [] });
    expect(out.next).toContain('empty');
  });
});

describe('restore_page', () => {
  it('restores by title, read against the Trash, and round-trips what trash_page moved', async () => {
    const { call, sent } = await connect();
    await call('trash_page', { page: 'deploys' });
    const { out } = await call('restore_page', { page: 'Deploys' });
    expect(sent.map((s) => `${s.method} ${s.path}`)).toEqual([
      'POST /trash/deploys',
      'GET /trash',
      'POST /trash/deploys/restore',
    ]);
    expect(out).toMatchObject({ restored: ['deploys', 'rollbacks'], topLevel: false });
    expect(out.next).toContain('back where it stood');
  });

  it('takes a subpage that went with its page, by id', async () => {
    const { call, sent } = await connect();
    await call('restore_page', { page: 'rollbacks' });
    expect(sent.at(-1)).toEqual({ method: 'POST', path: '/trash/rollbacks/restore' });
  });

  it('says when it came back at the top level', async () => {
    const { call } = await connect({
      'POST /trash/deploys/restore': () => Response.json({ restored: ['deploys'], topLevel: true }),
    });
    const { out } = await call('restore_page', { page: 'deploys' });
    expect(out.next).toContain('top level');
  });

  it('refuses a title several pages share, naming each, and restores nothing', async () => {
    const { call, sent } = await connect();
    const { isError, text } = await call('restore_page', { page: 'notes' });
    expect(isError).toBe(true);
    expect(text).toContain('2 pages are titled "notes": name one by its id (n1, n2).');
    expect(sent.some((s) => s.path.endsWith('/restore'))).toBe(false);
  });

  it('refuses a page not in the Trash, naming the ones there, or an empty Trash', async () => {
    const { call } = await connect();
    const none = await call('restore_page', { page: 'Holidays' });
    expect(none.isError).toBe(true);
    expect(none.text).toContain('No page "Holidays" in the page Trash. Pages: "Deploys" (deploys)');
    const empty = await connect({}, []);
    const nothing = await empty.call('restore_page', { page: 'Holidays' });
    expect(nothing.text).toContain('No page "Holidays" in the page Trash: it holds no pages.');
  });

  it('answers the api’s refusal for a connection that may not restore', async () => {
    const { call } = await connect({
      'GET /trash': () => Response.json({ error: 'forbidden' }, { status: 403 }),
    });
    const { isError } = await call('restore_page', { page: 'deploys' });
    expect(isError).toBe(true);
  });
});

describe('no agent removes a page for good', () => {
  it('has no tool that deletes forever or empties the Trash, and no Trash tool sends a DELETE', async () => {
    const names = MCP_TOOL_VERBS.map((v) => v.mcp.tool);
    expect(names).toEqual(
      expect.arrayContaining(['trash_page', 'list_page_trash', 'restore_page']),
    );
    expect(names.filter((n) => /forever|empty|purge/.test(n))).toEqual([]);
    const { call, sent } = await connect();
    await call('trash_page', { page: 'deploys' });
    await call('list_page_trash', {});
    await call('restore_page', { page: 'deploys' });
    expect(sent.filter((s) => s.method === 'DELETE')).toEqual([]);
  });
});
