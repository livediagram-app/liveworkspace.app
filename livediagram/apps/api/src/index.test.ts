import { describeFrontDoor } from '@liveworkspace/api-core/testing/front-door-suite';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the async deps the request path touches before dispatch, so the worker's front-door gates run alone.
// `Bearer guest-token:<id>` stands in for a verified guest token.
vi.mock('./auth/accounts', () => ({
  getPersonIdentity: async (_env: unknown, request: Request) => {
    const bearer = request.headers.get('Authorization') ?? '';
    return bearer.startsWith('Bearer guest-token:')
      ? { kind: 'guest', guestId: bearer.slice('Bearer guest-token:'.length) }
      : null;
  },
  accountCredentials: () => null,
}));
const { resolveApiTokenMock } = vi.hoisted(() => ({ resolveApiTokenMock: vi.fn() }));
vi.mock('./db', () => ({
  resolveApiToken: resolveApiTokenMock,
  listDocumentsByOwner: async () => [],
}));

const { resolveWorkbenchSessionMock, handleDocumentsMock } = vi.hoisted(() => ({
  resolveWorkbenchSessionMock: vi.fn(),
  handleDocumentsMock: vi.fn(async () => new Response(null, { status: 204 })),
}));
vi.mock('./auth/workbench-session', async (original) => ({
  ...(await original<typeof import('./auth/workbench-session')>()),
  resolveWorkbenchSession: resolveWorkbenchSessionMock,
}));
vi.mock('./routes/documents', () => ({ handleDocuments: handleDocumentsMock }));

vi.mock('./routes/share', () => ({
  handleShare: async ({ segments }: { segments: string[] }) =>
    new Response('{}', { status: segments[2] === 'REAL' ? 200 : 404 }),
}));

import worker from './index';
import type { Env } from './types';

function env(): Env {
  return {} as unknown as Env;
}
function get(path: string, headers: Record<string, string> = {}): Request {
  return new Request(`https://api.test${path}`, { method: 'GET', headers });
}

describeFrontDoor({
  item: 'document',
  worker,
  resolveApiTokenMock,
  resolveWorkbenchSessionMock,
  handleItemsMock: handleDocumentsMock,
  app: 'livediagram',
});

// A guest is who their guest token says (liveworkspace/docs/specs/003-accounts/accounts.md "Guests"); nothing a request names in a
// header makes anyone a guest.
describe('worker guest identity', () => {
  beforeEach(() => resolveApiTokenMock.mockResolvedValue(null));

  it("keys a guest's writes on their guest id", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const res = await worker.fetch(
      new Request('https://api.test/api/folders', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer guest-token:guest_1',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'f' }),
      }),
      { WRITE_RATE_LIMITER: { limit } } as unknown as Env,
    );
    expect(res.status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: 'guest_1' });
  });

  it('reads a request with no token as no one, whatever header it sends', async () => {
    const res = await worker.fetch(
      new Request('https://x.test/api/folders', { headers: { 'X-Owner-Id': 'guest_1' } }),
      env(),
    );
    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).toContain('authentication required');
  });

  it('does not touch a Bearer caller, whose owner id IS an account id', async () => {
    resolveApiTokenMock.mockResolvedValue({
      ownerId: 'user_2abcDEF',
      tokenId: 'tok-1',
      readOnly: false,
    });
    const res = await worker.fetch(
      get('/api/documents', { Authorization: `Bearer lwt_${'a'.repeat(40)}` }),
      env(),
    );
    expect(res.status).not.toBe(401);
  });
});

const LVD = `lwt_${'a'.repeat(40)}`;

describe('read-only API token enforcement (docs/specs/015-api/mcp-server.md §4.11)', () => {
  beforeEach(() => {
    resolveApiTokenMock.mockReset();
    resolveApiTokenMock.mockResolvedValue({
      ownerId: 'user_ro',
      tokenId: 'tok-ro',
      readOnly: true,
    });
  });

  const RO = { Authorization: `Bearer ${LVD}` };

  it('403s the share-link list, which holds every code and the password', async () => {
    // A read-only token must not be able to lift an edit link.
    const res = await worker.fetch(
      new Request('https://api.test/api/documents/d1/share', { headers: RO }),
      env(),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'read_only_token' });
  });

  // docs/specs/015-api/mcp-server.md "Edits in the view": a view's edit is an ordinary changeset POST, so a read-only
  // token's is refused here whatever the view sent, a forged rename or move with the MCP's own client header included.
  it('403s an edit through the MCP view from a read-only token, a forged one included', async () => {
    const bodies = [
      { operations: [{ op: 'set', target: 'id:"a"', fields: { label: 'Forged' } }] },
      { operations: [{ op: 'move', target: 'id:"a"', by: [40, 0] }] },
    ];
    for (const body of bodies) {
      const res = await worker.fetch(
        new Request('https://api.test/api/documents/d1/tabs/t1/changesets', {
          method: 'POST',
          headers: { ...RO, 'X-Livediagram-Client': 'mcp', 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
        env(),
      );
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'read_only_token' });
    }
  });
});

// API tokens carried over from the old livediagram.app (docs/migration.md step 1.5, @liveworkspace/api-kit api-token.ts): `lvd_`
// takes the token path as `lwt_` does.
describe('carried-over lvd_ API tokens', () => {
  beforeEach(() => {
    resolveApiTokenMock.mockReset();
    resolveApiTokenMock.mockResolvedValue({
      ownerId: 'user_old',
      tokenId: 'tok-old',
      readOnly: false,
    });
  });

  it('resolves a well-formed lvd_ token as the token it is', async () => {
    const token = `lvd_${'b'.repeat(43)}`;
    const res = await worker.fetch(
      get('/api/documents', { Authorization: `Bearer ${token}` }),
      env(),
    );
    expect(res.status).not.toBe(401);
    expect(resolveApiTokenMock).toHaveBeenCalledWith(expect.anything(), token);
  });

  it('asks past the kept answer for the token’s own read sent with no-cache, as the one MCP does', async () => {
    const token = `lwt_${'c'.repeat(43)}`;
    const headers = { Authorization: `Bearer ${token}`, 'Cache-Control': 'no-cache' };
    await worker.fetch(get('/api/tokens/current', headers), env());
    expect(resolveApiTokenMock).toHaveBeenCalledWith(expect.anything(), token, { fresh: true });
  });

  it('refuses a cut-short lvd_ bearer as a token, never reading it as anyone else', async () => {
    const res = await worker.fetch(
      get('/api/documents', { Authorization: 'Bearer lvd_short' }),
      env(),
    );
    expect(res.status).toBe(401);
    expect(resolveApiTokenMock).not.toHaveBeenCalled();
  });
});
