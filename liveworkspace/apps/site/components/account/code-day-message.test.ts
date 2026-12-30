import { describe, expect, it } from 'vitest';
import { codeDayMessage } from './SignInFlow';

// An address's day of codes (liveworkspace/docs/specs/003-accounts/sign-in.md "A day's codes per address"): the
// accounts Worker's refusal gets its own words, naming Google and GitHub when the page offers them.
describe('codeDayMessage', () => {
  it("says the day's codes are all sent, and points at Google or GitHub when there is one", () => {
    expect(codeDayMessage('TOO_MANY_CODES', 'Google')).toBe(
      'Too many codes sent to this address today. Continue with Google, or try again tomorrow.',
    );
    expect(codeDayMessage('TOO_MANY_CODES', 'Google or GitHub')).toBe(
      'Too many codes sent to this address today. Continue with Google or GitHub, or try again tomorrow.',
    );
    expect(codeDayMessage('TOO_MANY_CODES', null)).toBe(
      'Too many codes sent to this address today. Try again tomorrow.',
    );
  });

  it('leaves every other answer to the page', () => {
    expect(codeDayMessage('RATE_LIMITED', 'Google')).toBeNull();
    expect(codeDayMessage('CODE_SIGN_IN_LOCKED', 'Google')).toBeNull();
    expect(codeDayMessage(undefined, 'Google')).toBeNull();
  });
});
