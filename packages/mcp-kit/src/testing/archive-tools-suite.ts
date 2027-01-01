// archive_<noun>, unarchive_<noun> and find_<collection>'s `archived` (each product's docs/specs/015-api/mcp-server.md
// "Archived"), run by its archive-tools.test.ts over its own tools.
import { describe, expect, it } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '../env';
import type { ToolSuiteFacts } from './tool-words';

export function describeArchiveTools({ registerTools, noun, collection }: ToolSuiteFacts): void {
  const idKey = `${noun}Id`;

  // archive_item, unarchive_item and find_items's `archived` (docs/specs/015-api/mcp-server.md "Archived").

  type Registered = { name: string; handler: (args: unknown, extra: unknown) => Promise<unknown> };
  const AUTHED = { authInfo: { token: 'tok_test' } };

  function harness(answer: (method: string, path: string) => Response) {
    const calls: { method: string; path: string; body: unknown; code: string | null }[] = [];
    const site = 'https://www.example.app';
    const registered: Registered[] = [];
    const server = {
      registerTool: (name: string, _config: unknown, handler: Registered['handler']) => {
        registered.push({ name, handler });
      },
    } as unknown as McpServer;
    const env = {
      CONSENT_BASE_URL: site,
      API: {
        fetch: async (request: Request) => {
          const url = new URL(request.url);
          if (url.pathname.endsWith('/events')) return new Response(null, { status: 204 });
          const text = await request.text();
          calls.push({
            method: request.method,
            path: `${url.pathname}${url.search}`,
            body: text ? JSON.parse(text) : null,
            code: request.headers.get('X-Share-Code'),
          });
          return answer(request.method, url.pathname);
        },
      },
    } as unknown as Env;
    registerTools(server, env);
    const tool = (name: string) => registered.find((r) => r.name === name)!;
    return { calls, site, tool };
  }

  const result = (r: unknown) =>
    JSON.parse((r as { content: { text: string }[] }).content[0]!.text) as Record<string, unknown>;

  describe(`archive_${noun}`, () => {
    it('archives through the api and says so', async () => {
      const { calls, tool } = harness(() => Response.json({ [noun]: { id: 'd1', name: 'Old' } }));
      const answer = await tool(`archive_${noun}`).handler({ [idKey]: 'd1' }, AUTHED);
      expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
        `POST /api/${collection}/d1/archive`,
      ]);
      expect(result(answer)).toEqual({ archived: `${noun}`, id: 'd1', name: 'Old' });
    });

    it('answers a teammate who is not the owner in words', async () => {
      const { tool } = harness(() => Response.json({ error: 'not_owner' }, { status: 403 }));
      const answer = (await tool(`archive_${noun}`).handler({ [idKey]: 'd1' }, AUTHED)) as {
        isError: boolean;
        content: { text: string }[];
      };
      expect(answer.isError).toBe(true);
      expect(answer.content[0]!.text).toContain('owner can archive it');
    });
  });

  describe(`unarchive_${noun}`, () => {
    it('moves it to the top of My Work by default, and names the team it went to', async () => {
      const { calls, tool } = harness((_m, path) =>
        path === '/api/teams'
          ? Response.json({ teams: [{ id: 't1', name: 'Crew' }] })
          : Response.json({
              [noun]: { id: 'd1', name: 'Old', teamId: path.includes('d2') ? 't1' : null },
            }),
      );
      const mine = await tool(`unarchive_${noun}`).handler({ [idKey]: 'd1' }, AUTHED);
      expect(result(mine)).toMatchObject({ unarchived: `${noun}`, id: 'd1', library: 'personal' });
      expect(result(mine).url).toContain('/d1');
      const team = await tool(`unarchive_${noun}`).handler({ [idKey]: 'd2', teamId: 't1' }, AUTHED);
      expect(result(team)).toMatchObject({ library: 'Crew' });
      expect(calls.filter((c) => c.path.endsWith('/unarchive'))).toEqual([
        {
          method: 'POST',
          path: `/api/${collection}/d1/unarchive`,
          body: { folderId: null, teamId: null },
          code: null,
        },
        {
          method: 'POST',
          path: `/api/${collection}/d2/unarchive`,
          body: { folderId: null, teamId: 't1' },
          code: null,
        },
      ]);
    });
  });

  describe(`find_${collection} with archived`, () => {
    it('asks the index for the Archived alone and marks each found', async () => {
      const { calls, tool } = harness((_m, path) =>
        path === '/api/teams'
          ? Response.json({ teams: [] })
          : Response.json({ [collection]: [{ id: 'd1', name: 'Old', savedAt: 1, teamId: null }] }),
      );
      const answer = await tool(`find_${collection}`).handler({ archived: true }, AUTHED);
      expect(calls.map((c) => c.path)).toContain(`/api/${collection}?team=all&limit=20&archived=1`);
      expect(result(answer)).toMatchObject({
        count: 1,
        [collection]: [{ id: 'd1', archived: true }],
      });
    });
  });

  // What others shared with the person, and an item named by its share link's address
  // (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the person"), through this product's own tools.
  describe(`find_${collection} with shared`, () => {
    it('asks for what others shared alone, each with the person’s role and its owner', async () => {
      const row = { id: 'd1', name: 'Theirs', savedAt: 1, teamId: null };
      const { calls, tool } = harness(() =>
        Response.json({
          [collection]: [
            { ...row, role: 'view', ownerName: 'Ada' },
            // An api that knows no `shared` answers with the library: none of it is passed off as shared.
            { ...row, id: 'd2' },
          ],
        }),
      );
      const answer = await tool(`find_${collection}`).handler(
        { shared: true, query: 'theirs' },
        AUTHED,
      );
      expect(calls.map((c) => c.path)).toEqual([`/api/${collection}?shared=1&limit=20&q=theirs`]);
      expect(result(answer)).toMatchObject({
        count: 1,
        [collection]: [{ id: 'd1', library: 'shared', shared: true, role: 'view', owner: 'Ada' }],
      });
    });
  });

  describe('a share link’s address as the id', () => {
    const SHARED = `/${noun}/shared?s=AB12`;
    const words = (r: unknown) => (r as { content: { text: string }[] }).content[0]!.text;

    it('is opened through the share door, and the tool asks with its code', async () => {
      const { calls, site, tool } = harness((_m, path) =>
        path.startsWith('/api/share/')
          ? Response.json({ [noun]: { id: 'd1', name: 'Theirs' }, role: 'view', tabId: null })
          : Response.json({ [noun]: { id: 'd1', name: 'Theirs' } }),
      );
      const answer = await tool(`archive_${noun}`).handler({ [idKey]: site + SHARED }, AUTHED);
      expect(calls.map((c) => [c.path, c.code])).toEqual([
        ['/api/share/AB12', null],
        [`/api/${collection}/d1/archive`, 'AB12'],
      ]);
      expect(result(answer)).toMatchObject({ id: 'd1' });
    });

    it('is refused in words behind a password, when dead, and on another site', async () => {
      const refusedBy = async (error: string, status: number, address?: string) => {
        const { site, tool } = harness(() => Response.json({ error }, { status }));
        const answer = await tool(`archive_${noun}`).handler(
          { [idKey]: address ?? site + SHARED },
          AUTHED,
        );
        expect(answer).toMatchObject({ isError: true });
        return words(answer);
      };
      expect(await refusedBy('password_required', 401)).toContain('Never ask for the password');
      expect(await refusedBy('domain_not_allowed', 403)).toContain('certain email domains');
      expect(await refusedBy('not_found', 404)).toContain('doesn’t open anything');
      expect(await refusedBy('not_found', 404, `https://example.com${SHARED}`)).toContain(
        'isn’t the address of',
      );
    });
  });
}
