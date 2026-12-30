import { describe, expect, it } from 'vitest';
import { isAccountMethodEvent, isAccountMethodPair } from './account-methods';

describe('the new account and sign-in events', () => {
  it('are the two actions with a method of the list, and nothing else', () => {
    for (const action of ['AccountCreated', 'AccountSignedIn']) {
      expect(isAccountMethodPair('Session', action)).toBe(true);
      for (const type of ['Email', 'Google', 'GitHub', 'Unknown'])
        expect(isAccountMethodEvent({ category: 'Session', action, type })).toBe(true);
      for (const type of ['AlreadySignedIn', 'ada@example.com', null, undefined, 7])
        expect(isAccountMethodEvent({ category: 'Session', action, type })).toBe(false);
    }
    for (const other of [
      null,
      'Session',
      {},
      { category: 'Session' },
      { category: 'Session', action: 'SignedUp', type: 'Email' },
      { category: 'Session', action: 'toString', type: 'Email' },
    ])
      expect(isAccountMethodEvent(other)).toBe(false);
  });
});
