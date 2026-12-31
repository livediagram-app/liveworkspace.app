import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { ItemNoun, TestWorker, ReachedContext } from './bindings';

// A workspace session at the front door (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "The choke
// point by scope"): every route class the Explorer uses reaches its route as the person, and every account class is refused
// before any route runs. Each route module is a stub that answers 204, so reaching it is the proof.
export function describeWorkspaceSession(
  f: ItemNoun & {
    worker: TestWorker;
    resolveWorkbenchSessionMock: Mock;
    reached: Mock;
    /** The route classes only some products have, and the stub each reaches. */
    alsoReached: [method: string, path: string, handler: string][];
    /** The routes only some products refuse one. */
    alsoRefused: [method: string, path: string][];
  },
): void {
  const { item, worker, resolveWorkbenchSessionMock, reached, alsoReached, alsoRefused } = f;
  const Item = `${item[0]!.toUpperCase()}${item.slice(1)}`;
  const LVW = `lvw_${'w'.repeat(43)}.${'0f'.repeat(32)}`;
  const SESSION: Record<string, unknown> = {
    sessionId: 'abcdef12-0000-4000-8000-000000000000',
    ownerId: 'user_1',
    tokenId: 'tok1',
    pairingId: 'pair1',
    scope: 'workspace',
    [`${item}Id`]: null,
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
      {},
    );

  describe('a workspace session at the front door', () => {
    beforeEach(() => {
      reached.mockClear();
      resolveWorkbenchSessionMock.mockReset();
      resolveWorkbenchSessionMock.mockResolvedValue({ ok: true, workbench: SESSION });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    it.each([
      ['GET', 'capabilities', 'handleCapabilities'],
      ['GET', 'templates/kanban', 'handleCatalogues'],
      ['GET', 'preferences', 'handlePreferences'],
      ['GET', 'participants/user_1', 'handleParticipants'],
      ['GET', 'share/CODE2345', 'handleShare'],
      ['GET', `${item}s`, `handle${Item}s`],
      ['POST', `${item}s`, `handle${Item}s`],
      ['GET', `${item}s/any-doc`, `handle${Item}s`],
      ['PUT', `${item}s/any-doc/tabs/t1`, `handle${Item}s`],
      ['POST', `${item}s/any-doc/copy`, `handle${Item}s`],
      ['POST', `${item}s/any-doc/share`, `handle${Item}s`],
      ['DELETE', `${item}s/any-doc`, `handle${Item}s`],
      ['POST', `${item}s/any-doc/room-ticket`, `handle${Item}s`],
      ['GET', 'folders', 'handleFolders'],
      ['GET', 'trash', 'handleTrash'],
      ['POST', 'trash/doc1/restore', 'handleTrash'],
      ['GET', 'teams', 'handleTeams'],
      ['GET', 'teams/team1/library', 'handleTeams'],
      ...alsoReached,
    ])('lets %s %s reach its route as the person', async (method, path, handler) => {
      const res = await call(method, path);

      expect(res.status).toBe(204);
      expect(reached).toHaveBeenCalledWith(handler, expect.anything());
      const ctx = reached.mock.calls[0]![1] as ReachedContext;
      expect(ctx.workbench).toEqual(SESSION);
      expect(ctx.accountUserId).toBeNull();
      expect(ctx.token).toBeNull();
      expect(ctx.resolveOwner()).toBe('user_1');
      expect(ctx.verifiedUserId).toBe('user_1');
    });

    it.each([
      ['GET', 'account'],
      ['DELETE', 'account'],
      ['GET', 'tokens'],
      ['POST', 'tokens'],
      ['DELETE', 'tokens/current'],
      ['PUT', 'preferences'],
      ['PUT', 'participants/user_1'],
      ['GET', 'participants/user_2'],
      ['POST', 'teams'],
      ['GET', 'teams/invites'],
      ['POST', 'teams/team1/members'],
      ['DELETE', 'teams/team1/members/user_2'],
      ['GET', 'teams/team1/invite-link'],
      ['PUT', `${item}s/any-doc/tabs/t1/presence`],
      ...alsoRefused,
    ])('refuses %s %s as workbench_confined before any route runs', async (method, path) => {
      const res = await call(method, path);

      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'workbench_confined' });
      expect(reached).not.toHaveBeenCalled();
    });

    // Workbenches are liveworkspace's (liveworkspace/docs/specs/011-workbench/workbench.md): /api/workbench/* goes there before the
    // session is looked at, and accounts takes a session for nothing but ending itself.
    it('leaves /api/workbench/* to liveworkspace without resolving the session', async () => {
      const res = await call('GET', 'workbench/pairings');

      expect(res.status).toBe(503);
      expect(resolveWorkbenchSessionMock).not.toHaveBeenCalled();
      expect(reached).not.toHaveBeenCalled();
    });

    it('lets a share link reach the route', async () => {
      const link = await call('GET', `${item}s/any-doc`, { 'X-Share-Code': 'CODE2345' });

      expect(link.status).toBe(204);
    });

    it('keeps a view session to browsing and reading', async () => {
      resolveWorkbenchSessionMock.mockResolvedValue({
        ok: true,
        workbench: { ...SESSION, level: 'view' },
      });

      const write = await call('POST', `${item}s/any-doc/copy`);
      const read = await call('GET', `${item}s`);

      expect([write.status, read.status]).toEqual([403, 204]);
      expect(await write.json()).toEqual({ error: 'workbench_read_only' });
    });
  });
}
