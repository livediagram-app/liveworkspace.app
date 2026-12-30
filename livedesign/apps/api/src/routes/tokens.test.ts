import { describeTokenRoutes } from '@liveworkspace/api-core/testing/tokens-suite';
import { makeTestRouteContext } from './test-route-context';
import { vi } from 'vitest';
import { handleTokens } from './tokens';

const { db } = vi.hoisted(() => ({
  db: {
    // The revoke itself is tested in db/api-tokens.test.ts; here it is a seam.
    revokePresentedToken: vi.fn(),
    getParticipant: vi.fn(),
  },
}));
vi.mock('../db', () => db);
// The account's name is its profile at the accounts Worker (accounts/profiles.ts).
vi.mock('../accounts/profiles', () => ({ getParticipant: db.getParticipant }));

// /api/tokens/current over the mocked token service.
describeTokenRoutes({ app: 'livedesign', makeTestRouteContext, handleTokens, db });
