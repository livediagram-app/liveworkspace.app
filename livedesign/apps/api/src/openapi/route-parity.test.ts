import { fileURLToPath } from 'node:url';
import { createDispatchProbe } from '@liveworkspace/api-core/testing/dispatch-probe';
import { describeRouteParity } from '@liveworkspace/api-core/testing/route-parity-suite';
import { vi } from 'vitest';
import worker from '../index';
import { setGrantVerifierForTests } from '../index-service';
import { answerDesignRequest } from '../design-room/design-route';
import { ROUTE_MANIFEST } from './manifest';

// Probe as a signed-in caller, so the signed-in-only surfaces (teams, tokens,
// OAuth exchange) route instead of answering 401 for every path under them.
vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async () => ({
    kind: 'account',
    userId: 'user_probe',
    email: null,
    teams: [{ id: 'probe-param', name: 'Probe', role: 'owner' }],
  }),
  accountCredentials: () => null,
}));
// Every participant id names someone, so GET /participants/{id} answers rather than 404ing.
vi.mock('../accounts/profiles', async () => ({
  ...(await import('../test-profiles')),
  getParticipant: async (_env: unknown, id: string) => ({
    id,
    name: 'Probe',
    color: '#000',
    createdAt: 1,
  }),
}));

// The published manifest against this app's real dispatch (docs/specs/015-api/api-documentation.md "Drift test").
describeRouteParity({
  probe: createDispatchProbe({
    src: fileURLToPath(new URL('..', import.meta.url).href),
    worker,
    setGrantVerifierForTests,
    app: 'livedesign',
    room: 'DESIGN_ROOM',
    db: 'DESIGN_DB',
    env: () => ({
      // The liveworkspace accounts Worker, which keeps settings and profiles (accounts/client.ts): reached
      // through the fetch trap below.
      ACCOUNTS_URL: 'http://accounts.invalid',
      ACCOUNTS_CLIENT_ID: 'probe-client',
      ACCOUNTS_CLIENT_SECRET: 'probe-secret',
    }),
    answer: answerDesignRequest,
  }),
  manifest: ROUTE_MANIFEST,
  atLeast: { segments: 15, storage: 30 },
});
