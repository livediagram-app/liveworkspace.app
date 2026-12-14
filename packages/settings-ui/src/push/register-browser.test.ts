// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUSH_THIS_DEVICE_KEY } from '@liveworkspace/settings/push';
import { registerThisBrowser } from './register-browser';
import type { PhoneHost } from './phone-host';

// Turning push on for this browser, shared by Settings › Phone Notifications and the welcome's Connect step
// (liveworkspace/docs/specs/003-accounts/onboarding.md): subscribed and kept at accounts, or undone.

afterEach(() => localStorage.clear());

const subscription = (unsubscribe = vi.fn(async () => true)) =>
  ({
    toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe,
  }) as unknown as PushSubscription;

const host = (ok: boolean) => {
  const request = vi.fn(async () =>
    ok
      ? {
          ok: true,
          data: {
            device: {
              id: 'd1',
              label: 'Safari on iOS',
              app: 'liveworkspace',
              createdAt: 1,
              lastSentAt: null,
            },
          },
        }
      : { ok: false, status: 503, error: 'unavailable' },
  );
  const phone = { app: 'liveworkspace', request } as unknown as PhoneHost;
  return Object.assign(phone, { request });
};

describe('registerThisBrowser', () => {
  it('keeps the subscription at accounts and remembers this device', async () => {
    const phone = host(true);
    const result = await registerThisBrowser(phone, 'KEY', async () => ({
      ok: true,
      subscription: subscription(),
    }));
    expect(result).toMatchObject({ ok: true, device: { id: 'd1' } });
    expect(phone.request).toHaveBeenCalledWith(
      '/push/devices',
      'POST',
      expect.objectContaining({
        endpoint: 'https://push.example/1',
        app: 'liveworkspace',
      }),
    );
    expect(JSON.parse(localStorage.getItem(PUSH_THIS_DEVICE_KEY)!)).toEqual({
      id: 'd1',
      endpoint: 'https://push.example/1',
    });
  });

  it('says why when the browser refuses, and asks accounts nothing', async () => {
    const phone = host(true);
    expect(
      await registerThisBrowser(phone, 'KEY', async () => ({ ok: false, reason: 'blocked' })),
    ).toEqual({ ok: false, reason: 'blocked' });
    expect(phone.request).not.toHaveBeenCalled();
  });

  it('undoes the subscription when accounts would not keep it', async () => {
    const unsubscribe = vi.fn(async () => true);
    const result = await registerThisBrowser(host(false), 'KEY', async () => ({
      ok: true,
      subscription: subscription(unsubscribe),
    }));
    expect(result).toEqual({ ok: false, reason: 'register' });
    expect(unsubscribe).toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_THIS_DEVICE_KEY)).toBeNull();
  });
});
