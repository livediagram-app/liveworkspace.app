import { describeIndexAdapters } from '@liveworkspace/api-core/testing/index-adapters-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { handleFolders } from './folders';
import { handleDocumentIndexRoutes, handleDocumentList } from './document-index-routes';
import { handleShare } from './share';
import { handleTeams } from './teams';
import { handleTrash } from './trash';
import type { RouteContext } from './context';

// The doors API clients (the MCP server, the CLI) still call, answered from the index in the shapes they have
// always read (index-adapters.ts): each is one index request per page, as the caller (an API token's account,
// with this app's key).

// A document with no Community post: the share resolve asks its room (routes/share.ts).
const ENV = {
  INDEX_ORIGIN: 'https://index.test',
  INDEX_KEY: 'k',
  DOCUMENT_ROOM: {
    idFromName: (name: string) => name,
    get: () => ({ community: async () => null }),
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
  item: 'document',
  handleFolders,
  handleItemIndexRoutes: handleDocumentIndexRoutes,
  handleItemList: handleDocumentList,
  handleShare,
  handleTeams,
  handleTrash,
  room: 'DOCUMENT_ROOM',
  app: 'liveknowledge',
});

describe('the Trash, folders, teams and links', () => {
  // A link's previews (image.svg, image.png, card) are liveworkspace's: the router sends them there
  // (liveworkspace/docs/specs/006-media/previews.md), so here they are paths like any other.
  it('404s every share path but the resolve, the previews included, and passes the index refusal on', async () => {
    for (const [method, path] of [
      ['POST', '/api/share/CODE2345'],
      ['GET', '/api/share'],
      ['GET', '/api/share/CODE2345/image.svg'],
      ['GET', '/api/share/CODE2345/card'],
    ] as const) {
      expect((await handleShare(ctx(method, path))).status, `${method} ${path}`).toBe(404);
    }
    routes['GET /share/GONE2345'] = () => Response.json({ error: 'not_found' }, { status: 404 });
    const gone = await handleShare(ctx('GET', '/api/share/GONE2345'));
    expect(gone.status).toBe(404);
    expect(await gone.json()).toEqual({ error: 'not_found' });
  });

  // The sign-in rule's refusals keep their domains, for the visitor's restricted page.
  it('passes a sign-in refusal on with the domains it names', async () => {
    routes['GET /share/RULE2345'] = () =>
      Response.json({ error: 'domain_not_allowed', domains: ['acme.com'] }, { status: 403 });
    const refused = await handleShare(ctx('GET', '/api/share/RULE2345'));
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'domain_not_allowed', domains: ['acme.com'] });
  });
});
