import { describeWorkspaceSession } from '@liveworkspace/api-core/testing/workbench-workspace-suite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// A workspace session at the front door (docs/specs/013-workspace/blueprints/workbench-embeds.md "The choke point
// by scope"): every route class the Explorer uses reaches its route as the person, and every account class is
// refused before any route runs. Each route module is a stub that answers 204, so reaching it is the proof.
vi.mock('./auth/accounts', () => ({ getPersonIdentity: async () => null }));
vi.mock('./db', () => ({ resolveApiToken: vi.fn() }));

// One stub per route module the dispatch names: it records the context it was handed and answers 204.
const { resolveWorkbenchSessionMock, reached, stub } = vi.hoisted(() => {
  const reached = vi.fn();
  return {
    resolveWorkbenchSessionMock: vi.fn(),
    reached,
    stub: (name: string) => ({
      [name]: async (ctx: unknown) => {
        reached(name, ctx);
        return new Response(null, { status: 204 });
      },
    }),
  };
});
vi.mock('./auth/workbench-session', async (original) => ({
  ...(await original<typeof import('./auth/workbench-session')>()),
  resolveWorkbenchSession: resolveWorkbenchSessionMock,
}));

vi.mock('./routes/account', () => stub('handleAccount'));
vi.mock('./routes/ai-read-notes', () => stub('handleAiReadNotes'));
vi.mock('./routes/catalogues', () => stub('handleCatalogues'));
vi.mock('./routes/community', () => stub('handleCommunity'));
vi.mock('./routes/capabilities', () => stub('handleCapabilities'));
vi.mock('./routes/shape-libraries', () => stub('handleShapeLibraries'));
vi.mock('./routes/documents', () => stub('handleDocuments'));
vi.mock('./routes/folders', () => stub('handleFolders'));
vi.mock('./routes/images', () => stub('handleImages'));
vi.mock('./routes/participants', () => stub('handleParticipants'));
vi.mock('./routes/preferences', () => stub('handlePreferences'));
vi.mock('./routes/share', () => stub('handleShare'));
vi.mock('./routes/teams', () => stub('handleTeams'));
vi.mock('./routes/trash', () => stub('handleTrash'));
vi.mock('./routes/drive', () => stub('handleDrive'));
vi.mock('./routes/tokens', () => stub('handleTokens'));

import worker from './index';
import type { WorkbenchContext } from './routes/context';
import type { Env } from './types';

const LVW = `lvw_${'w'.repeat(43)}.${'0f'.repeat(32)}`;
const SESSION: WorkbenchContext = {
  sessionId: 'abcdef12-0000-4000-8000-000000000000',
  ownerId: 'user_1',
  tokenId: 'tok1',
  pairingId: 'pair1',
  scope: 'workspace',
  documentId: null,
  folderId: null,
  tabId: null,
  origin: 'https://w.example',
  level: 'edit',
  expiresAt: 1,
};

const call = (method: string, path: string, headers: Record<string, string> = {}) =>
  worker.fetch(
    new Request(`https://api.test/api/${path}`, {
      method,
      headers: { Authorization: `Bearer ${LVW}`, ...headers },
    }),
    {} as unknown as Env,
  );

describeWorkspaceSession({
  item: 'document',
  worker,
  resolveWorkbenchSessionMock,
  reached,
  alsoReached: [
    ['PUT', 'documents/any-doc/folder', 'handleDocuments'],
    ['POST', 'folders', 'handleFolders'],
    ['DELETE', 'folders/f1', 'handleFolders'],
    ['GET', 'images', 'handleImages'],
    ['POST', 'images', 'handleImages'],
    ['PUT', 'shape-libraries/lib1', 'handleShapeLibraries'],
  ],
  alsoRefused: [
    ['POST', 'ai/read-notes'],
    ['GET', 'drive'],
    ['GET', 'community'],
    ['POST', 'documents/any-doc/community'],
    ['GET', 'forms/abc'],
  ],
});

describe('a workspace session at the front door', () => {
  beforeEach(() => {
    reached.mockClear();
    resolveWorkbenchSessionMock.mockReset();
    resolveWorkbenchSessionMock.mockResolvedValue({ ok: true, workbench: SESSION });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('refuses the guest header but lets a share link reach the route', async () => {
    const guest = await call('GET', 'documents/any-doc', { 'X-Owner-Id': 'guest-1' });
    const link = await call('GET', 'documents/any-doc', { 'X-Share-Code': 'CODE2345' });

    expect(guest.status).toBe(403);
    expect(link.status).toBe(204);
  });

  it('keeps a view session to browsing and reading', async () => {
    resolveWorkbenchSessionMock.mockResolvedValue({
      ok: true,
      workbench: { ...SESSION, level: 'view' },
    });

    const write = await call('POST', 'folders');
    const list = await call('GET', 'documents/any-doc/share');
    const read = await call('GET', 'documents');

    expect([write.status, list.status, read.status]).toEqual([403, 403, 204]);
    expect(await write.json()).toEqual({ error: 'workbench_read_only' });
  });
});
