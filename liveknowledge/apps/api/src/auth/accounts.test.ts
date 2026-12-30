import { describePersonIdentity } from '@liveworkspace/api-core/testing/person-identity-suite';
import { describe, expect, it, vi } from 'vitest';
import { accountCredentials, getPersonIdentity } from './accounts';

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
  domain: 'liveknowledge.app',
  items: 'documents',
  workbenchSessions: true,
});

describe('accountCredentials', () => {
  it('is this app’s client at the accounts Worker, or null when any part is unset', () => {
    const env = {
      ACCOUNTS_URL: 'https://accounts.test',
      ACCOUNTS_CLIENT_ID: 'liveknowledge',
      ACCOUNTS_CLIENT_SECRET: 'secret',
    };
    expect(accountCredentials(env)).toEqual({
      accountsUrl: 'https://accounts.test',
      clientId: 'liveknowledge',
      clientSecret: 'secret',
    });
    expect(accountCredentials({ ...env, ACCOUNTS_URL: undefined })).toBeNull();
    expect(accountCredentials({ ...env, ACCOUNTS_CLIENT_ID: undefined })).toBeNull();
    expect(accountCredentials({ ...env, ACCOUNTS_CLIENT_SECRET: undefined })).toBeNull();
  });
});
