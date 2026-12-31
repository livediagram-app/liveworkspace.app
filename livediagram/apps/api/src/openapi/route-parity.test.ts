import { fileURLToPath } from 'node:url';
import { createDispatchProbe } from '@liveworkspace/api-core/testing/dispatch-probe';
import { describeRouteParity } from '@liveworkspace/api-core/testing/route-parity-suite';
import { vi } from 'vitest';
import worker from '../index';
import { setGrantVerifierForTests } from '../index-service';
import { answerDocumentRequest } from '../document-room/document-route';
import { ROUTE_MANIFEST } from './manifest';

// Probe as a signed-in caller, so the signed-in-only surfaces (teams, tokens,
// account routes) route instead of answering 401 for every path under them.
vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async () => ({
    kind: 'account',
    userId: 'user_probe',
    email: null,
    teams: [{ id: 'probe-param', name: 'Probe', role: 'owner' }],
  }),
}));

// The published manifest against this app's real dispatch (docs/specs/015-api/api-documentation.md "Drift test").
describeRouteParity({
  probe: createDispatchProbe({
    src: fileURLToPath(new URL('..', import.meta.url).href),
    worker,
    setGrantVerifierForTests,
    app: 'livediagram',
    room: 'DOCUMENT_ROOM',
    db: 'DOCUMENT_DB',
    env: (trap) => ({
      PERSON_STORE: trap('PERSON_STORE'),
      AI: { run: async () => null },
      // Diagrams kept in GitHub (docs/specs/027-repositories/github-diagrams.md): the feature configured, its
      // storage trapped (the room's own `GITHUB_KEEP` too). GitHub itself is the trapped `fetch`.
      GITHUB_INSTALLATION: trap('GITHUB_INSTALLATION'),
      GITHUB_KEEP: trap('GITHUB_KEEP'),
      GITHUB_APP_ID: '1',
      GITHUB_APP_SLUG: 'probe',
      GITHUB_APP_PRIVATE_KEY: 'probe-key',
      GITHUB_APP_CLIENT_ID: 'probe',
      GITHUB_APP_CLIENT_SECRET: 'probe-key',
      GITHUB_WEBHOOK_SECRET: 'probe-key',
      GITHUB_TOKEN_KEY: btoa('0'.repeat(32)),
    }),
    answer: answerDocumentRequest,
  }),
  manifest: ROUTE_MANIFEST,
  atLeast: { segments: 20, storage: 40 },
});
