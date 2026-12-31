import { describeIndexAdapters } from '@liveworkspace/api-core/testing/index-adapters-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { handleFolders } from './folders';
import { handleProjectIndexRoutes, handleProjectList } from './project-index-routes';
import { handleShare } from './share';
import { handleTeams } from './teams';
import { handleTrash } from './trash';
import type { RouteContext } from './context';

// The doors API clients (the MCP server, the CLI) still call, answered from the index in the shapes they have
// always read (index-adapters.ts): each is one index request per page, as the caller (an API token's account,
// with this app's key).

// A plan with no Community post: the share resolve asks its room (routes/share.ts).
const ENV = {
  INDEX_ORIGIN: 'https://index.test',
  INDEX_KEY: 'k',
  PLAN_ROOM: {
    idFromName: (name: string) => name,
    get: (name: string) => ({
      community: async () => null,
      communityPostTitle: async () => null,
      keepImagesOnPurge: async (planId: string, keep: boolean) => {
        calls.push({
          method: 'ROOM',
          path: `${name} keepImagesOnPurge ${planId} ${keep}`,
          search: '',
          body: '',
        });
      },
    }),
  },
} as unknown as Env;

let calls: { method: string; path: string; search: string; body: string }[] = [];
let routes: Record<string, () => Response> = {};

beforeEach(() => {
  calls = [];
  routes = {};
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const path = url.pathname.replace('/api/index', '');
    calls.push({ method: req.method, path, search: url.search, body: await req.text() });
    const answer = routes[`${req.method} ${path}`];
    return answer ? answer() : Response.json({ error: 'not_found' }, { status: 404 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function ctx(
  method: string,
  path: string,
  opts: { body?: unknown; headers?: Record<string, string> } = {},
) {
  const url = new URL(`https://api.test${path}`);
  return {
    request: new Request(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...opts.headers },
      ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
    }),
    env: ENV,
    url,
    segments: url.pathname.replace(/^\//, '').split('/'),
    accountUserId: null,
    verifiedUserId: 'user_a',
    accountEmail: null,
    resolveOwner: () => 'user_a',
    token: { id: 'tok1' },
    workbench: null,
    teams: [{ id: 'team1', name: 'Design', role: 'member' }],
    bearer: null,
  } as unknown as RouteContext;
}

describeIndexAdapters({
  item: 'project',
  handleFolders,
  handleItemIndexRoutes: handleProjectIndexRoutes,
  handleItemList: handleProjectList,
  handleShare,
  handleTeams,
  handleTrash,
  room: 'PLAN_ROOM',
  keepsImages: true,
  app: 'liveplanner',
});

describe('the index doors on one plan', () => {
  it('takes an item offline for good, not to the Trash', async () => {
    routes['DELETE /items/P'] = () => new Response(null, { status: 204 });
    const res = await handleProjectIndexRoutes(
      ctx('DELETE', '/api/projects/P', { headers: { 'X-Project-Conversion': 'offline' } }),
    );
    expect(res!.status).toBe(204);
    // Its 204 carries the CORS headers every other answer does, so a cross-origin caller can read it.
    expect(res!.headers.get('Access-Control-Allow-Origin')).toBe('*');
    // The room hears first that its purge keeps the cards' pictures, which go on in the browser
    // (docs/specs/026-plan/items.md "Offline plans").
    expect(calls.map((c) => `${c.method} ${c.path}${c.search}`)).toEqual([
      'ROOM P keepImagesOnPurge P true',
      'DELETE /items/P?permanent=true&reason=offline',
    ]);
  });

  it('takes the note back when the index refuses to take the plan offline', async () => {
    routes['DELETE /items/P'] = () => Response.json({ error: 'forbidden' }, { status: 403 });
    const res = await handleProjectIndexRoutes(
      ctx('DELETE', '/api/projects/P', { headers: { 'X-Project-Conversion': 'offline' } }),
    );
    expect(res!.status).toBe(403);
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'ROOM P keepImagesOnPurge P true',
      'DELETE /items/P',
      'ROOM P keepImagesOnPurge P false',
    ]);
  });
});
