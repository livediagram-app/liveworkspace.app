// The words every screen gives a refused trip to Google or GitHub (sign-in-refusals.ts; Work Tracker 1776 and 2046).
import { describe, expect, it } from 'vitest';
import {
  GITHUB_SAME_EMAIL,
  GOOGLE_SAME_EMAIL,
  isKnownRefusal,
  isSignInProvider,
  sameEmailLine,
  signInRefusal,
} from './sign-in-refusals';

const CODES = [
  'email_does_not_match',
  'account_already_linked_to_different_user',
  'email_not_verified',
  'account_not_linked',
  'email_not_found',
  'access_denied',
  'state_mismatch',
  'state_not_found',
  'state_invalid',
  'please_restart_the_process',
  'invalid_code',
  'no_code',
  'unable_to_link_account',
  'link_failed',
  'unable_to_get_user_info',
  'internal_server_error',
  'unable_to_create_user',
  'unable_to_create_session',
  'google_off',
  'github_off',
  'already_connected',
  'session_ended',
];

describe('signInRefusal', () => {
  it('says another email address plainly: sign-in needs the same one, Drive can use any', () => {
    const words = signInRefusal('email_does_not_match', 'link');
    expect(words.body).toMatch(/different email address/);
    expect(words.body).toMatch(/same email as your liveworkspace account/);
    expect(words.body).toMatch(/Google Drive can use any Google account/);
    expect(signInRefusal('email_does_not_match', 'sign-in')).toEqual(words);
    expect(signInRefusal('email_does_not_match', 'link', 'google')).toEqual(words);
    expect(GOOGLE_SAME_EMAIL).toMatch(/same email address as your liveworkspace account/);
  });

  it('words GitHub’s refusals as GitHub’s, about its verified primary email, never naming Google', () => {
    expect(signInRefusal('email_does_not_match', 'link', 'github').body).toMatch(
      /verified primary email is the same/,
    );
    expect(signInRefusal('email_not_found', 'sign-in', 'github')).toEqual({
      title: 'GitHub Has No Verified Email',
      body: expect.stringMatching(/no verified primary email.*use your email code/),
    });
    expect(signInRefusal('unable_to_link_account', 'link', 'github').body).toMatch(
      /primary email to be verified/,
    );
    expect(signInRefusal('access_denied', 'sign-in', 'github').title).toBe('GitHub Was Cancelled');
    expect(signInRefusal('github_off', 'link', 'github').body).toBe(
      'GitHub sign-in isn’t offered here just now.',
    );
    for (const code of CODES.filter((c) => c !== 'google_off')) {
      const { title, body } = signInRefusal(code, 'link', 'github');
      expect(`${title} ${body}`, code).not.toMatch(/Google/);
    }
  });

  it('words every known code for what it is, never as an expired link', () => {
    for (const provider of ['google', 'github'] as const) {
      for (const code of CODES) {
        expect(isKnownRefusal(code), code).toBe(true);
        const { title, body } = signInRefusal(code, 'link', provider);
        expect(title.length, code).toBeGreaterThan(0);
        expect(body, code).not.toMatch(/expired/);
      }
    }
  });

  it('gives an unknown or missing code the flow’s general line, and knows nothing off the prototype', () => {
    expect(isKnownRefusal('toString')).toBe(false);
    expect(isKnownRefusal(null)).toBe(false);
    expect(isKnownRefusal(undefined)).toBe(false);
    expect(signInRefusal('toString', 'link').body).toBe(
      'Google couldn’t be connected just now. Try again in a moment.',
    );
    expect(signInRefusal(null, 'sign-in').body).toBe(
      'Signing in with Google didn’t finish. Try again, or use your email.',
    );
    expect(signInRefusal(undefined, 'sign-in', 'github').body).toBe(
      'Signing in with GitHub didn’t finish. Try again, or use your email.',
    );
  });
});

describe('sameEmailLine', () => {
  it('says the rule for each provider offered, in one line for both', () => {
    expect(sameEmailLine({ google: true, github: false })).toBe(GOOGLE_SAME_EMAIL);
    expect(sameEmailLine({ google: false, github: true })).toBe(GITHUB_SAME_EMAIL);
    expect(sameEmailLine({ google: true, github: true })).toMatch(
      /Google or GitHub needs the account with the same email address.*verified primary email.*Google Drive/,
    );
    expect(sameEmailLine({ google: false, github: false })).toBeNull();
  });

  it('knows the two providers and nothing else', () => {
    expect(isSignInProvider('google')).toBe(true);
    expect(isSignInProvider('github')).toBe(true);
    expect(isSignInProvider('gitlab')).toBe(false);
    expect(isSignInProvider(null)).toBe(false);
  });
});
