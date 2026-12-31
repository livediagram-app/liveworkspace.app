import { describeFrontDoor } from '@liveworkspace/api-core/testing/front-door-suite';
import { vi } from 'vitest';

// Mock the async deps the request path touches before dispatch, so the worker's front-door gates run alone.
vi.mock('./auth/accounts', () => ({
  getPersonIdentity: async () => null,
  accountCredentials: () => null,
}));
const { resolveApiTokenMock } = vi.hoisted(() => ({ resolveApiTokenMock: vi.fn() }));
vi.mock('./db', () => ({
  resolveApiToken: resolveApiTokenMock,
  listDesignsByOwner: async () => [],
}));

const { resolveWorkbenchSessionMock, handleDesignsMock } = vi.hoisted(() => ({
  resolveWorkbenchSessionMock: vi.fn(),
  handleDesignsMock: vi.fn(async () => new Response(null, { status: 204 })),
}));
vi.mock('./auth/workbench-session', async (original) => ({
  ...(await original<typeof import('./auth/workbench-session')>()),
  resolveWorkbenchSession: resolveWorkbenchSessionMock,
}));
vi.mock('./routes/designs', () => ({ handleDesigns: handleDesignsMock }));

vi.mock('./routes/share', () => ({
  handleShare: async ({ segments }: { segments: string[] }) =>
    new Response('{}', { status: segments[2] === 'REAL' ? 200 : 404 }),
}));

import worker from './index';

describeFrontDoor({
  item: 'design',
  worker,
  resolveApiTokenMock,
  resolveWorkbenchSessionMock,
  handleItemsMock: handleDesignsMock,
  app: 'livedesign',
});
