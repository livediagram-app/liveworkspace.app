import { describeFrontDoor } from '@liveworkspace/api-core/testing/front-door-suite';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the async deps the request path touches before dispatch, so the worker's front-door gates run alone.
vi.mock('./auth/accounts', () => ({
  getPersonIdentity: async () => null,
  accountCredentials: () => null,
}));
const { resolveApiTokenMock } = vi.hoisted(() => ({ resolveApiTokenMock: vi.fn() }));
vi.mock('./db', () => ({
  resolveApiToken: resolveApiTokenMock,
  listProjectsByOwner: async () => [],
}));

const { resolveWorkbenchSessionMock, handleProjectsMock } = vi.hoisted(() => ({
  resolveWorkbenchSessionMock: vi.fn(),
  handleProjectsMock: vi.fn(async () => new Response(null, { status: 204 })),
}));
vi.mock('./auth/workbench-session', async (original) => ({
  ...(await original<typeof import('./auth/workbench-session')>()),
  resolveWorkbenchSession: resolveWorkbenchSessionMock,
}));
vi.mock('./routes/projects', () => ({ handleProjects: handleProjectsMock }));

vi.mock('./routes/share', () => ({
  handleShare: async ({ segments }: { segments: string[] }) =>
    new Response('{}', { status: segments[2] === 'REAL' ? 200 : 404 }),
}));

import worker from './index';
import type { RouteContext } from './routes/context';
import type { Env } from './types';
import { PROJECT_FILE_MAX_BYTES } from '@liveplanner/project';

function env(): Env {
  return {} as unknown as Env;
}

const LVD = `lwt_${'a'.repeat(40)}`;

describeFrontDoor({
  item: 'project',
  worker,
  resolveApiTokenMock,
  resolveWorkbenchSessionMock,
  handleItemsMock: handleProjectsMock,
  app: 'liveplanner',
});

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

  // An agent with a view token never adds a picture to a plan (docs/specs/026-plan/item-types.md "Image fields",
  // "Agents"): neither the upload nor the grant check a card write makes first.
  it('403s an image upload and a grant check from a read-only token', async () => {
    for (const path of ['/api/images?p=plan-1', '/api/images/grants?p=plan-1']) {
      const res = await worker.fetch(
        new Request(`https://api.test${path}`, { method: 'POST', headers: RO, body: '{}' }),
        env(),
      );
      expect(res.status, path).toBe(403);
      expect(await res.json()).toEqual({ error: 'read_only_token' });
    }
  });
});

// The body cap (docs/specs/015-api/api.md "Rate limiting") holds whatever the headers say: a chunked body declares
// no Content-Length (Number(null) is 0, which used to pass), so the gate counts the bytes it reads.
describe('the write body cap', () => {
  // A body of `chunks` pieces of `size` bytes that declares no length, as a chunked upload does.
  const chunkedPut = (
    chunks: number,
    size: number,
    extra: Record<string, string> = {},
    target: { method: string; path: string } = { method: 'PUT', path: '/api/projects/doc1' },
  ) => {
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent === chunks) return controller.close();
        sent++;
        controller.enqueue(new TextEncoder().encode('x'.repeat(size)));
      },
    });
    return new Request(`https://api.test${target.path}`, {
      method: target.method,
      headers: { 'Content-Type': 'application/json', ...extra },
      body,
      duplex: 'half',
    } as RequestInit);
  };

  beforeEach(() => {
    resolveApiTokenMock.mockResolvedValue(null);
    handleProjectsMock.mockClear();
  });

  // A whole plan's file has its own, larger cap (Work Tracker 1019): a full plan's export imports back.
  it('lets a plan file past MAX_BODY_BYTES reach its route, up to its own cap, and no other write', async () => {
    const file = { method: 'POST', path: '/api/projects/doc1/file' };
    let read = 0;
    handleProjectsMock.mockImplementation((async (ctx: RouteContext) => {
      read = (await ctx.request.arrayBuffer()).byteLength;
      return new Response(null, { status: 201 });
    }) as never);
    const under = await worker.fetch(chunkedPut(19, 1024 * 1024, {}, file), env());
    expect(under.status).toBe(201);
    expect(read).toBe(19 * 1024 * 1024);
    handleProjectsMock.mockClear();
    const past = await worker.fetch(chunkedPut(21, 1024 * 1024, {}, file), env());
    expect(past.status).toBe(413);
    const declared = await worker.fetch(
      new Request(`https://api.test${file.path}`, {
        method: 'POST',
        headers: { 'Content-Length': String(PROJECT_FILE_MAX_BYTES + 1) },
        body: '{}',
      }),
      env(),
    );
    expect(declared.status).toBe(413);
    // The file's export, another route under the plan and a create keep the outer cap.
    for (const other of [
      { method: 'PUT', path: '/api/projects/doc1/file' },
      { method: 'POST', path: '/api/projects/doc1/items' },
      { method: 'POST', path: '/api/projects' },
    ]) {
      const res = await worker.fetch(chunkedPut(9, 1024 * 1024, {}, other), env());
      expect(res.status, `${other.method} ${other.path}`).toBe(413);
    }
    expect(handleProjectsMock).not.toHaveBeenCalled();
    handleProjectsMock.mockImplementation(async () => new Response(null, { status: 204 }));
  });
});
