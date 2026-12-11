// Turning push on for this browser (liveworkspace/docs/specs/003-accounts/push.md "Settings"): asks permission,
// subscribes, and registers the subscription with accounts as one of the account's devices. Settings › Phone
// Notifications and the welcome's Connect step (onboarding.md) both turn it on through this, so they never drift.
import { PUSH_DEVICES_PATH } from '@liveworkspace/settings/push';
import { pushDeviceLabel, subscribeThisBrowser, writeThisDevice } from './browser-push';
import type { PhoneHost, PushDeviceView } from './phone-host';

export type RegisterResult =
  | { ok: true; device: PushDeviceView }
  | { ok: false; reason: 'blocked' | 'dismissed' | 'failed' | 'register' };

/** Subscribes this browser with the deployment's key and keeps it at accounts. A subscription accounts would not
 *  keep is undone, so the browser is never left half on. */
export async function registerThisBrowser(
  phone: PhoneHost,
  publicKey: string,
  subscribe = subscribeThisBrowser,
): Promise<RegisterResult> {
  const subscribed = await subscribe(publicKey);
  if (!subscribed.ok) return { ok: false, reason: subscribed.reason };
  const json = subscribed.subscription.toJSON();
  const result = await phone.request<{ device: PushDeviceView }>(PUSH_DEVICES_PATH, 'POST', {
    endpoint: json.endpoint,
    keys: json.keys,
    label: pushDeviceLabel(navigator.userAgent),
    app: phone.app,
  });
  if (!result.ok) {
    void subscribed.subscription.unsubscribe().catch(() => {});
    return { ok: false, reason: 'register' };
  }
  writeThisDevice({ id: result.data.device.id, endpoint: json.endpoint ?? '' });
  return { ok: true, device: result.data.device };
}
