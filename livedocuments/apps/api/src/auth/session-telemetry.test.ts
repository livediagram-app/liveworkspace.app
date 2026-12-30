import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIGN_IN_METHOD_TOKENS } from '@liveworkspace/auth-client/sign-in-methods';
import { ACCOUNTS_ON, stubAccounts, type FakeAccounts } from '../test-accounts';
import type { Env } from '../types';
import { reportSignIn } from './session-telemetry';

const firstTouch = new Request('https://example.test/api/auth/callback', {
  headers: { Cookie: `lw_first_touch=${encodeURIComponent('s=producthunt&c=launch')}` },
});

// Session·SignedUp / SignedIn are counted server-side (docs/specs/017-telemetry/telemetry.md), once per
// completed sign-in, from the /api/auth/callback. These pin the rule: a new account is SignedUp and
// never also SignedIn; a known one is SignedIn; telemetry off counts nothing. Whether an account is new
// to livedocuments is the accounts Worker's sighting, recorded either way.

const TELEMETRY = { TELEMETRY_ENABLED: 'true', TELEMETRY_KEY: 'k' } as Partial<Env>;
const env = (over: Partial<Env> = {}) => ({ ...ACCOUNTS_ON, ...TELEMETRY, ...over }) as Env;

let accounts: FakeAccounts;
beforeEach(() => {
  accounts = stubAccounts();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const counted = () => accounts.telemetry.map((e) => [e.category, e.action, e.type]);

describe('reportSignIn (docs/specs/017-telemetry/telemetry.md sign-up / sign-in count)', () => {
  it('counts a new account as SignedUp only', async () => {
    expect(await reportSignIn(env(), 'user_abc')).toBe('SignedUp');
    expect(counted()).toEqual([
      ['Session', 'SignedUp', null],
      ['Session', 'Attributed', 'Unknown'],
      ['Session', 'SignedUpWith', 'Unknown'],
    ]);
    expect(accounts.sightings.has('user_abc')).toBe(true);
  });

  // Where sign-ups come from (liveworkspace/docs/specs/008-telemetry/telemetry.md): the channel of the first touch
  // the callback's request carries, in the same batch, and never the cookie's own words.
  it('sends the channel of the first touch with a sign-up', async () => {
    expect(await reportSignIn(env(), 'user_abc', firstTouch)).toBe('SignedUp');
    expect(counted()).toEqual([
      ['Session', 'SignedUp', null],
      ['Session', 'Attributed', 'ProductHunt'],
      ['Session', 'SignedUpWith', 'Unknown'],
    ]);
    expect(accounts.sightings.has('user_abc')).toBe(true);
  });

  it('counts a known account as SignedIn', async () => {
    accounts.sightings.add('user_abc');
    expect(await reportSignIn(env(), 'user_abc')).toBe('SignedIn');
    expect(counted()).toEqual([
      ['Session', 'SignedIn', null],
      ['Session', 'SignedInWith', 'Unknown'],
    ]);
  });

  // How people sign in (liveworkspace/docs/specs/008-telemetry/telemetry.md): the accounts Worker says how the session
  // was signed in to, and only that token is sent.
  it.each(SIGN_IN_METHOD_TOKENS)('counts a sign-up and a sign-in made with %s', async (method) => {
    accounts.signInMethods.set('sess_1', method);
    expect(await reportSignIn(env(), 'user_abc', undefined, 'sess_1')).toBe('SignedUp');
    expect(await reportSignIn(env(), 'user_abc', undefined, 'sess_1')).toBe('SignedIn');
    expect(counted()).toEqual([
      ['Session', 'SignedUp', null],
      ['Session', 'Attributed', 'Unknown'],
      ['Session', 'SignedUpWith', method],
      ['Session', 'SignedIn', null],
      ['Session', 'SignedInWith', method],
    ]);
    expect(JSON.stringify(counted())).not.toMatch(/sess_1|user_abc/);
  });

  it('sends Unknown for a method that is not in the list', async () => {
    accounts.signInMethods.set('sess_1', 'ada@example.com');
    await reportSignIn(env(), 'user_abc', undefined, 'sess_1');
    expect(counted().at(-1)).toEqual(['Session', 'SignedUpWith', 'Unknown']);
  });

  it('records the sighting but counts nothing with telemetry off', async () => {
    expect(await reportSignIn(env({ TELEMETRY_ENABLED: undefined }), 'user_abc')).toBeNull();
    expect(accounts.sightings.has('user_abc')).toBe(true);
    expect(accounts.telemetry).toHaveLength(0);
  });

  it('never throws when the accounts Worker does', async () => {
    accounts.failWith = 502;
    expect(await reportSignIn(env(), 'user_abc')).toBeNull();
    expect(accounts.telemetry).toHaveLength(0);
  });
});
