import { describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';

// `./image-result` reaches the resvg WASM renderer, which cannot load here; the stub hands back the
// structured result so the reported folder can be read.
vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { registerTools } from './tools';

// create_site and default folders (docs/specs/015-api/mcp-server.md §4.3,
// docs/specs/013-workspace/default-folders.md): the create carries the creation intent of the first
// tab, and the result names the folder the site landed in.

type Created = { folderId: string | null; teamId: string | null } | undefined;

function harness(created: Created, lookups: Record<string, unknown> = {}) {
  const posted: Record<string, unknown>[] = [];
  const requested: string[] = [];
  let handler: ((args: unknown, extra: unknown) => Promise<unknown>) | undefined;
  const server = {
    registerTool: (name: string, _config: unknown, h: typeof handler) => {
      if (name === 'create_site') handler = h;
    },
  } as unknown as McpServer;
  const env = {
    API: {
      fetch: async (request: Request) => {
        const path = new URL(request.url).pathname.replace(/^\/api/, '');
        requested.push(`${request.method} ${path}`);
        if (path === '/events') return new Response(null, { status: 204 });
        if (request.method === 'POST' && path === '/sites') {
          posted.push(await request.json<Record<string, unknown>>());
          return Response.json(created ? { site: { id: 'd', ...created } } : {});
        }
        const answer = lookups[path];
        if (answer === undefined) return new Response('nope', { status: 503 });
        return Response.json(answer);
      },
    },
  } as unknown as Env;
  registerTools(server, env);
  const run = async (tabs: unknown[], extra: Record<string, unknown> = {}) =>
    (await handler!({ name: 'Doc', tabs, ...extra }, { authInfo: { token: 'tok' } })) as {
      structuredContent: { folder: string };
    };
  return { run, posted, requested };
}

const blank = { name: 'Tab' };

// Making a site is a use, unless the model says not (docs/specs/015-api/mcp-server.md §4.3,
// docs/specs/013-workspace/explorer-home.md "Making a site").
describe('create_site markUsed', () => {
  it('sends nothing when the model gives none: the making counts', async () => {
    const { run, posted } = harness(undefined);
    await run([blank]);
    expect(posted[0]).not.toHaveProperty('markUsed');
  });

  it.each([true, false])('passes markUsed: %s through to the create', async (markUsed) => {
    const { run, posted } = harness(undefined);
    await run([blank], { markUsed });
    expect(posted[0]!.markUsed).toBe(markUsed);
  });
});

describe('create_site intent', () => {
  it('sends pages for a blank tab', async () => {
    const { run, posted } = harness(undefined);
    await run([blank]);
    expect(posted[0]!.intent).toEqual({ mode: 'pages', tabKind: 'diagram' });
  });

  it.each(['blank-wireframe-browser', 'blank', 'wireframe-portfolio', 'wireframe-online-store'])(
    'sends pages for a %s template tab',
    async (template) => {
      const { run, posted } = harness(undefined);
      await run([{ name: 'Tab', template }]);
      expect(posted[0]!.intent).toEqual({ mode: 'pages', tabKind: 'diagram' });
    },
  );
});

describe('create_site folder', () => {
  it('says the name of their own space when the site landed at the root', async () => {
    const own = { id: 'my_user_ada', name: 'Ada’s Space' };
    const { run, requested } = harness(
      { folderId: null, teamId: null },
      { '/teams': { teams: [], own } },
    );
    expect((await run([blank])).structuredContent.folder).toBe('Ada’s Space');
    expect(requested.filter((r) => r.startsWith('GET') && !r.includes('/tabs/'))).toEqual([
      'GET /teams',
    ]);
  });

  it('reports My Work, the site made, when that name can’t be read', async () => {
    const { run } = harness({ folderId: null, teamId: null });
    expect((await run([blank])).structuredContent.folder).toBe('My Work');
  });

  it('names the personal default folder it landed in', async () => {
    const { run } = harness(
      { folderId: 'f1', teamId: null },
      { '/folders': { folders: [{ id: 'f1', name: 'Diagrams' }] } },
    );
    expect((await run([blank])).structuredContent.folder).toBe('Diagrams');
  });

  it('names the team default folder it landed in', async () => {
    const { run } = harness(
      { folderId: 'tf', teamId: 't1' },
      { '/teams/t1/library': { folders: [{ id: 'tf', name: 'Retros' }], sites: [] } },
    );
    expect((await run([blank])).structuredContent.folder).toBe('Retros');
  });

  it('says "your default folder" when the name cannot be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { run } = harness({ folderId: 'f1', teamId: null });
    expect((await run([blank])).structuredContent.folder).toBe('your default folder');
    expect(warn).toHaveBeenCalledWith('[mcp] create_site folder lookup failed status=503');
    warn.mockRestore();
  });
});

// A tab's own theme wins over the site's (docs/specs/015-api/mcp-server.md §4.3): a theme put on a tab was dropped.
describe('create_site themes', () => {
  it('gives the tab its own theme, else the site’s', async () => {
    const { run, posted } = harness({ folderId: null, teamId: null });
    await run([{ name: 'Own', theme: 'mocha' }], { theme: 'ocean' });
    await run([{ name: 'Doc' }], { theme: 'ocean', finish: 'sketch' });
    const tabs = posted.map((p) => (p.tabs as { theme?: string; finish?: string }[])[0]);
    expect(tabs.map((t) => t?.theme)).toEqual(['mocha', 'ocean']);
    expect(tabs[1]?.finish).toBe('sketch');
  });
});
