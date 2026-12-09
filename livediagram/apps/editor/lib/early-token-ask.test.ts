import { describe, expect, it } from 'vitest';
import { TOKEN_ASK_BOOT_GLOBAL, takeEarlyTokenAsk } from './early-token-ask';

// The boot script's ask adopted once (docs/specs/014-identity/auth-and-guest-access.md "Sign-in is always on").
describe('takeEarlyTokenAsk', () => {
  it('is null when the boot script asked nothing', () => {
    expect(takeEarlyTokenAsk({})).toBeNull();
  });

  it('answers with the early response once, then leaves later asks their own request', async () => {
    const answer = new Response('{}');
    const holder = { [TOKEN_ASK_BOOT_GLOBAL]: Promise.resolve(answer) };
    const early = takeEarlyTokenAsk(holder);
    expect(early).not.toBeNull();
    await expect(early!('/api/auth/token', { method: 'POST' })).resolves.toBe(answer);
    expect(takeEarlyTokenAsk(holder)).toBeNull();
  });

  it('passes a failed early ask on, for the caller to read as unknown', async () => {
    const failed = Promise.reject(new TypeError('offline'));
    failed.catch(() => {});
    const early = takeEarlyTokenAsk({ [TOKEN_ASK_BOOT_GLOBAL]: failed });
    await expect(early!('/api/auth/token')).rejects.toThrow('offline');
  });

  it('keeps the caller’s time limit: an abort rejects while the early ask is still out', async () => {
    const early = takeEarlyTokenAsk({ [TOKEN_ASK_BOOT_GLOBAL]: new Promise<Response>(() => {}) });
    const controller = new AbortController();
    const asked = early!('/api/auth/token', { signal: controller.signal });
    controller.abort();
    await expect(asked).rejects.toMatchObject({ name: 'AbortError' });
  });
});
