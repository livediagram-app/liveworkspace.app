import { describePersonIdentity } from '@liveworkspace/api-core/testing/person-identity-suite';
import { vi } from 'vitest';
import { getPersonIdentity } from './accounts';

const verifier = vi.hoisted(() => ({
  created: [] as { audience: string | string[] }[],
  verified: [] as string[],
}));
vi.mock('@liveworkspace/auth-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client')>()),
  createPersonVerifier: (options: { audience: string | string[] }) => {
    verifier.created.push(options);
    return async (token: string) => {
      verifier.verified.push(token);
      return null;
    };
  },
}));

// The rules are @liveworkspace/api-core's person-identity.test.ts; this is what the app binds.
describePersonIdentity({
  getPersonIdentity,
  verifier,
  domain: 'liveplanner.app',
  items: 'projects',
  workbenchSessions: true,
});
