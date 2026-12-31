import { describeWorkspaceSession } from '@liveworkspace/api-core/testing/workbench-workspace-suite';
import { vi } from 'vitest';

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
vi.mock('./routes/catalogues', () => stub('handleCatalogues'));
vi.mock('./routes/capabilities', () => stub('handleCapabilities'));
vi.mock('./routes/documents', () => stub('handleDocuments'));
vi.mock('./routes/folders', () => stub('handleFolders'));
vi.mock('./routes/images', () => stub('handleImages'));
vi.mock('./routes/participants', () => stub('handleParticipants'));
vi.mock('./routes/preferences', () => stub('handlePreferences'));
vi.mock('./routes/share', () => stub('handleShare'));
vi.mock('./routes/teams', () => stub('handleTeams'));
vi.mock('./routes/trash', () => stub('handleTrash'));
vi.mock('./routes/tokens', () => stub('handleTokens'));

import worker from './index';

describeWorkspaceSession({
  item: 'document',
  worker,
  resolveWorkbenchSessionMock,
  reached,
  alsoReached: [
    ['GET', 'images', 'handleImages'],
    ['POST', 'images', 'handleImages'],
  ],
  alsoRefused: [
    ['POST', 'migrate'],
    ['POST', 'guest-id'],
  ],
});
