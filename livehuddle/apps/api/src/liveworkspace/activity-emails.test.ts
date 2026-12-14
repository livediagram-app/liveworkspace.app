import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountsServiceFor, type TestAccountsService } from '../test-accounts-service';
import type { Env } from '../types';
import { reportOwnerActivity as reportActivityOf } from '@liveworkspace/index-app';
import { accountCredentials } from '../auth/accounts';
import { claimMilestone } from './emails';

// This api's send: index-app's report with the accounts credentials (routes/documents.ts, document-outbox.ts).
const reportOwnerActivity = (env: Env, ownerId: string, at: number) =>
  reportActivityOf(accountCredentials(env), ownerId, at);

const GUEST = '0f5ca4af-9a8a-4a60-be5e-1179e5555880';

let env: Env;
let accounts: TestAccountsService;

beforeEach(() => {
  env = {} as Env;
  accounts = accountsServiceFor(env);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The once-a-minute pacing is the canvas's (its summary push, document-room/document-outbox.ts); this sends.
describe('reportOwnerActivity', () => {
  it('reports an account’s save', async () => {
    await reportOwnerActivity(env, 'user_a', 1000);
    await reportOwnerActivity(env, 'user_a', 2000);
    expect(accounts.activity).toEqual([
      { userId: 'user_a', at: 1000 },
      { userId: 'user_a', at: 2000 },
    ]);
  });

  it('sends nothing for a guest or without sign-in', async () => {
    await reportOwnerActivity(env, GUEST, 1000);
    await reportOwnerActivity({} as Env, 'user_a', 1000);
    expect(accounts.activity).toEqual([]);
  });

  it('never rejects when liveworkspace is out of reach', async () => {
    accounts.failWith = 503;
    await expect(reportOwnerActivity(env, 'user_a', 1000)).resolves.toBeUndefined();
    accounts.failWith = null;
    await reportOwnerActivity(env, 'user_a', 1001);
    expect(accounts.activity).toEqual([{ userId: 'user_a', at: 1001 }]);
  });
});

describe('claimMilestone', () => {
  it('claims a milestone once, and never on doubt', async () => {
    accounts.sightings.add('user_a');
    expect(await claimMilestone(env, 'user_a', 'firstShare')).toBe(true);
    expect(await claimMilestone(env, 'user_a', 'firstShare')).toBe(false);
    expect(await claimMilestone(env, GUEST, 'milestone')).toBe(false);
    accounts.failWith = 503;
    expect(await claimMilestone(env, 'user_a', 'milestone')).toBe(false);
  });
});
