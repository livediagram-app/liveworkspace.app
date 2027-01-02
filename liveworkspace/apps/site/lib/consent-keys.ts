// What the first-touch boot script reads for an opt-out (lib/consent.ts). Only the layout, which writes that script when
// the site is built, needs the apps' keys, so they are apart from consent.ts, which every page loads.
import { DEVICE_PREFERENCES } from '@liveworkspace/settings/device';
import { ACCOUNT_TELEMETRY_KEY } from './consent';

/** Every key the boot script reads for an opt-out: the account's mirror and each app's preferences. */
export const CONSENT_PREFERENCE_KEYS: readonly string[] = [
  ACCOUNT_TELEMETRY_KEY,
  ...Object.values(DEVICE_PREFERENCES).map((app) => app.storageKey),
];
