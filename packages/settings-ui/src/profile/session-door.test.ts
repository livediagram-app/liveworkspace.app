import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { SettingsApiResult, SettingsRequest } from '../request';
import { sessionDoor } from './session-door';

// Where You're Signed In over the account API (liveworkspace/docs/specs/003-accounts/accounts.md "Where You're Signed
// In"): what a failure leaves in the console, so its cause can be told next time. bearer-security.test.ts has the rest.

const doorAnswering = (answer: SettingsApiResult<unknown>) =>
  sessionDoor((async () => answer) as unknown as SettingsRequest);

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('sessionDoor', () => {
  it('logs why a list could not be read: the status and the code, or an answer it does not know', async () => {
    const refused = doorAnswering({ ok: false, status: 403, error: 'SESSION_NOT_FRESH' });
    expect(await refused.sessions()).toBeNull();
    const odd = doorAnswering({ ok: true, data: { sessions: 'secret' } });
    expect(await odd.sessions()).toBeNull();
    expect(warn.mock.calls).toEqual([
      ['[settings] listing sessions failed', { status: 403, error: 'SESSION_NOT_FRESH' }],
      ['[settings] listing sessions failed', { status: 200, error: 'malformed' }],
    ]);
  });

  it('logs a sign-out that failed, without the session’s id', async () => {
    const down = doorAnswering({ ok: false, status: 503, error: 'storage_unavailable' });
    expect(await down.revokeSession('s-1')).toBe(false);
    expect(await down.revokeOtherSessions()).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('s-1');
  });

  it('reads a session with nothing in it, and logs nothing when all is well', async () => {
    const door = doorAnswering({ ok: true, data: { sessions: [{}] } });
    expect(await door.sessions()).toEqual([
      { id: '', current: false, userAgent: null, createdAt: '', updatedAt: '' },
    ]);
    expect(await door.revokeSession('s-1')).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });
});
