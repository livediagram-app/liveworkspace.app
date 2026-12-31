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
vi.mock('../person/profiles', () => ({ getParticipant: db.getParticipant }));

// /api/tokens/current over the mocked token service.
describeTokenRoutes({ app: 'livedocuments', makeTestRouteContext, handleTokens, db });
