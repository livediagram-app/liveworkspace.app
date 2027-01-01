// A create tool's `folder` and `space` (liveworkspace/docs/specs/021-mcp/mcp.md "Folders and moving"), as every
// product's MCP files what it makes. How words become a place is agent-verbs' places.test.ts; this holds each tool to
// sending it, saying it, and making nothing when it can't be found.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '../env';
import { connectTestClient } from './test-client';

export function describeCreatePlace(f: {
  registerTools: (server: McpServer, env: Env) => void;
  noun: string;
  collection: string;
  /** What else the tool is given, for each way it makes one. */
  ways: Record<string, unknown>[];
}): void {
  const { noun, collection } = f;
  const FOLDERS = [
    { id: 'f-finance', name: 'Finance', parentId: null, teamId: null },
    { id: 'f-notes', name: 'Notes', parentId: null, teamId: null },
    { id: 't-notes', name: 'Notes', parentId: null, teamId: 't1' },
  ];
  let posted: Record<string, unknown>[];
  let asked: string[];
  let refusal: { status: number; error: string } | null;

  const api = async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api/, '');
    asked.push(`${request.method} ${path}`);
    if (path === '/teams')
      return Response.json({
        teams: [{ id: 't1', name: 'Ops' }],
        own: { id: 'my_user_ada', name: 'Ada’s Space' },
      });
    if (path === '/folders') {
      const team = url.searchParams.get('team');
      const inTeam = (f: { teamId: string | null }) =>
        team === 'all' || (team === 'personal' ? f.teamId === null : f.teamId === team);
      return Response.json({ folders: FOLDERS.filter(inTeam) });
    }
    if (path === `/${collection}` && request.method === 'POST') {
      const body = await request.json<Record<string, unknown>>();
      if (refusal) return Response.json({ error: refusal.error }, { status: refusal.status });
      posted.push(body);
      const teamId = body.teamId === 'personal' ? null : (body.teamId ?? null);
      return Response.json(
        { [noun]: { id: body.id, name: body.name, folderId: body.folderId ?? null, teamId } },
        { status: 201 },
      );
    }
    // No lint of it: each tool answers without one.
    if (url.searchParams.has('view')) return Response.json({ error: 'not_found' }, { status: 404 });
    // Every other read of what was made (a tab's revision) and its site's start.
    const tab = { id: 't', name: 'Tab', rev: 1, elements: [] };
    return Response.json({
      tab,
      [noun]: { id: 'd', tabs: [tab] },
      lines: [],
      checks: [],
      pages: [],
    });
  };

  const create = async (args: Record<string, unknown>) => {
    const client = await connectTestClient(f.registerTools, api);
    return (await client.callTool({
      name: `create_${noun}`,
      arguments: { name: 'A', ...args },
    })) as {
      isError?: boolean;
      content: { text: string }[];
      structuredContent?: { folder?: string };
    };
  };

  beforeEach(() => {
    posted = [];
    asked = [];
    refusal = null;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  describe.each(f.ways)(`create_${noun} with a place, %j`, (way) => {
    it('files it in a folder of My Work named in words', async () => {
      await create({ ...way, folder: 'finance', space: 'My Work' });
      expect(posted[0]).toMatchObject({ folderId: 'f-finance', teamId: 'personal' });
    });

    it('names no place when given none, so a default folder still answers', async () => {
      await create(way);
      expect(posted[0]).not.toHaveProperty('folderId');
      expect(posted[0]).not.toHaveProperty('teamId');
      expect(asked).not.toContain('GET /folders');
    });
  });

  describe(`create_${noun} with a place`, () => {
    const way = f.ways[0]!;

    it('files it in a team’s folder, or at a team’s top, and says where', async () => {
      const inFolder = await create({ ...way, folder: 'Notes', space: 'Ops' });
      expect(posted[0]).toMatchObject({ folderId: 't-notes', teamId: 't1' });
      expect(inFolder.structuredContent?.folder, JSON.stringify(inFolder)).toBe('Notes in Ops');
      const atTop = await create({ ...way, space: 'ops' });
      expect(posted[1]).toMatchObject({ folderId: null, teamId: 't1' });
      expect(atTop.structuredContent?.folder).toBe('Ops');
    });

    it('makes nothing for a name two folders have, listing both, nor for an unknown one', async () => {
      const two = await create({ ...way, folder: 'Notes' });
      expect(two.isError).toBe(true);
      expect(two.content[0]!.text).toContain('f-notes');
      expect(two.content[0]!.text).toContain('t-notes');
      expect((await create({ ...way, folder: 'Nowhere' })).isError).toBe(true);
      expect(posted).toEqual([]);
    });

    it('names a folder the person can’t add to, and a read-only connection', async () => {
      refusal = { status: 403, error: 'not_team_member' };
      const closed = await create({ ...way, folder: 'Notes', space: 'Ops' });
      expect(closed.isError).toBe(true);
      expect(closed.content[0]!.text).toContain('You can’t add to “Notes” in Ops');
      refusal = { status: 403, error: 'read_only_token' };
      expect((await create({ ...way, folder: 'Finance' })).content[0]!.text).toContain('read-only');
    });
  });
}
