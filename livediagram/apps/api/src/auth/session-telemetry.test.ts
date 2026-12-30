import { describe, expect, it } from 'vitest';
import { accountsServiceFor } from '../test-accounts-service';
import { SIGN_IN_METHOD_TOKENS } from '@liveworkspace/auth-client/sign-in-methods';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { Env } from '../types';
import { reportSignIn } from './session-telemetry';

const firstTouch = new Request('https://example.test/api/auth/callback', {
  headers: { Cookie: `lw_first_touch=${encodeURIComponent('s=producthunt&c=launch')}` },
});

// Session·SignedUp / SignedIn are counted server-side (docs/specs/017-telemetry/telemetry.md), once per
// completed sign-in, from the /api/auth/callback. liveworkspace keeps which accounts this app has seen
// (recordSighting). These pin the rule: a new account is SignedUp and never also SignedIn; a known one
// is SignedIn; telemetry off counts nothing but still records the sighting, which milestone claims need.

function setUp(env: Partial<Env> = { ...TELEMETRY_ON }) {
  const sent = captureTelemetry();
  const accounts = accountsServiceFor(env);
  accounts.accounts.set('user_abc', { name: 'Ada', email: 'ada@example.test' });
  return { env: env as Env, sent, accounts };
}

const counted = (sent: ReturnType<typeof captureTelemetry>) =>
  sent.map((e) => [e.category, e.action, e.type]);

describe('reportSignIn (docs/specs/017-telemetry/telemetry.md sign-up / sign-in count)', () => {
  it('counts a new account as SignedUp only', async () => {
    const { env, sent } = setUp();
    expect(await reportSignIn(env, 'user_abc')).toBe('SignedUp');
    expect(counted(sent)).toEqual([
      ['Session', 'SignedUp', null],
      ['Session', 'Attributed', 'Unknown'],
      ['Session', 'SignedUpWith', 'Unknown'],
    ]);
  });

  // Where sign-ups come from (liveworkspace/docs/specs/008-telemetry/telemetry.md): the channel of the first touch
  // the callback's request carries, in the same batch, and never the cookie's own words.
  it('sends the channel of the first touch with a sign-up', async () => {
    const { env, sent } = setUp();
    expect(await reportSignIn(env, 'user_abc', firstTouch)).toBe('SignedUp');
    expect(counted(sent)).toEqual([
      ['Session', 'SignedUp', null],
      ['Session', 'Attributed', 'ProductHunt'],
      ['Session', 'SignedUpWith', 'Unknown'],
    ]);
  });

  it('counts a known account as SignedIn', async () => {
    const { env, sent, accounts } = setUp();
    accounts.sightings.add('user_abc');
    expect(await reportSignIn(env, 'user_abc')).toBe('SignedIn');
    expect(counted(sent)).toEqual([
      ['Session', 'SignedIn', null],
      ['Session', 'SignedInWith', 'Unknown'],
    ]);
  });

  // How people sign in (liveworkspace/docs/specs/008-telemetry/telemetry.md): the accounts Worker says how the session
  // was signed in to, and only that token is sent.
  it.each(SIGN_IN_METHOD_TOKENS)('counts a sign-up and a sign-in made with %s', async (method) => {
    const { env, sent, accounts } = setUp();
    accounts.signInMethods.set('sess_1', method);
    expect(await reportSignIn(env, 'user_abc', undefined, 'sess_1')).toBe('SignedUp');
    expect(await reportSignIn(env, 'user_abc', undefined, 'sess_1')).toBe('SignedIn');
    expect(counted(sent)).toEqual([
      ['Session', 'SignedUp', null],
      ['Session', 'Attributed', 'Unknown'],
      ['Session', 'SignedUpWith', method],
      ['Session', 'SignedIn', null],
      ['Session', 'SignedInWith', method],
    ]);
    expect(JSON.stringify(counted(sent))).not.toMatch(/sess_1|user_abc/);
  });

  it('sends Unknown for a method that is not in the list', async () => {
    const { env, sent, accounts } = setUp();
    accounts.signInMethods.set('sess_1', 'ada@example.com');
    await reportSignIn(env, 'user_abc', undefined, 'sess_1');
    expect(counted(sent).at(-1)).toEqual(['Session', 'SignedUpWith', 'Unknown']);
  });

  it('records the sighting but counts nothing with telemetry off', async () => {
    const { env, sent, accounts } = setUp({});
    expect(await reportSignIn(env, 'user_abc')).toBeNull();
    expect(accounts.sightings.has('user_abc')).toBe(true);
    expect(sent).toEqual([]);
  });

  it('does nothing without sign-in configured', async () => {
    const sent = captureTelemetry();
    expect(await reportSignIn({ ...TELEMETRY_ON } as Env, 'user_abc')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('never throws when liveworkspace fails', async () => {
    const { env, accounts } = setUp();
    accounts.failWith = 500;
    expect(await reportSignIn(env, 'user_abc')).toBeNull();
  });
});
