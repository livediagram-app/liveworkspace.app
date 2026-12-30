// The words every screen gives a refused trip to Google (google-refusals.ts; Work Tracker 1776).
import { describe, expect, it } from 'vitest';
import { GOOGLE_SAME_EMAIL, googleRefusal, isKnownGoogleRefusal } from './google-refusals';

describe('googleRefusal', () => {
  it('says another email address plainly: sign-in needs the same one, Drive can use any', () => {
    const words = googleRefusal('email_does_not_match', 'link');
    expect(words.body).toMatch(/different email address/);
    expect(words.body).toMatch(/same email as your liveworkspace account/);
    expect(words.body).toMatch(/Google Drive can use any Google account/);
    expect(googleRefusal('email_does_not_match', 'sign-in')).toEqual(words);
    expect(GOOGLE_SAME_EMAIL).toMatch(/same email address as your liveworkspace account/);
  });

  it('words every known code for what it is, never as an expired link', () => {
    for (const code of [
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
      'already_connected',
      'session_ended',
    ]) {
      expect(isKnownGoogleRefusal(code), code).toBe(true);
      const { title, body } = googleRefusal(code, 'link');
      expect(title.length, code).toBeGreaterThan(0);
      expect(body, code).not.toMatch(/expired/);
    }
  });

  it('gives an unknown or missing code the flow’s general line, and knows nothing off the prototype', () => {
    expect(isKnownGoogleRefusal('toString')).toBe(false);
    expect(isKnownGoogleRefusal(null)).toBe(false);
    expect(isKnownGoogleRefusal(undefined)).toBe(false);
    expect(googleRefusal('toString', 'link').body).toBe(
      'Google couldn’t be connected just now. Try again in a moment.',
    );
    expect(googleRefusal(null, 'sign-in').body).toBe(
      'Signing in with Google didn’t finish. Try again, or use your email.',
    );
  });
});
