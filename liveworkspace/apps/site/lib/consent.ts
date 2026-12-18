// The cookie choice on liveworkspace.app (liveworkspace/docs/specs/008-telemetry/telemetry.md "Consent first", Work
// Tracker 1946). The first-touch boot script runs before the page knows who is signed in, so it reads the signed-in
// account's events setting from a mirror the site keeps in this browser once it has read the setting: the person's
// own privacy choice, kept so it is honoured before the cookie choice is even asked. On an app's address the site's
// pages also follow that app's own preferences in this browser (each app's DEVICE_PREFERENCES key).

import { consentOff } from '@liveworkspace/attribution/consent';
import { DEVICE_PREFERENCES } from '@liveworkspace/settings/device';

/** `{"telemetryEnabled":false}` while the signed-in account's events are off; no key otherwise. */
export const ACCOUNT_TELEMETRY_KEY = 'liveworkspace:telemetry-choice:v1';

/** Every key the boot script reads for an opt-out: the account's mirror and each app's preferences. */
export const CONSENT_PREFERENCE_KEYS: readonly string[] = [
  ACCOUNT_TELEMETRY_KEY,
  ...Object.values(DEVICE_PREFERENCES).map((app) => app.storageKey),
];

/** The signed-in account's events setting, once read: off, nothing is kept and the notice goes; on, the mirror goes. */
export function rememberAccountTelemetry(enabled: boolean): void {
  try {
    if (enabled) localStorage.removeItem(ACCOUNT_TELEMETRY_KEY);
    else localStorage.setItem(ACCOUNT_TELEMETRY_KEY, JSON.stringify({ telemetryEnabled: false }));
  } catch {
    // Storage refused: the boot script can't read it either, and the page below still honours it.
  }
  if (!enabled) consentOff();
}
