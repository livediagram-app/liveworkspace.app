// The cookie choice's names and types (liveworkspace/docs/specs/008-telemetry/telemetry.md "Consent first", Work
// Tracker 1946), with no browser code: the boot script and the package's server entry read them here, and the browser
// functions live in consent.ts (`@liveworkspace/attribution/consent`), so a Worker that imports the package never
// loads `document` or `window`.

/** The choice's cookie. */
export const CONSENT_COOKIE = 'lw_consent';

/** A year. */
export const CONSENT_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

/** The attribute on `<html>` the boot script sets and the notice's visibility follows. */
export const CONSENT_ATTRIBUTE = 'data-lw-consent';

/** Set on `<html>` while the notice is open again from Cookie settings. */
export const CONSENT_OPEN_ATTRIBUTE = 'data-lw-consent-open';

/** Set on `<html>` on a path where the notice never shows (an editor's embed). */
export const CONSENT_QUIET_ATTRIBUTE = 'data-lw-consent-quiet';

/** The function the boot script leaves on `window` to write the first touch it holds, once accepted. */
export const FIRST_TOUCH_COMMIT = '__lwFirstTouch';

/** The suffix of every app's last-active-day key (`livediagram:v2:last-active-day`). */
export const LAST_ACTIVE_DAY_SUFFIX = ':v2:last-active-day';

export type ConsentChoice = 'granted' | 'denied';

/** What the page knows: a choice, none yet (`ask`), or `off` where nothing is kept whatever is chosen (the browser asks
 *  sites not to track, or the person's events are off). */
export type ConsentState = ConsentChoice | 'ask' | 'off';

/** `; domain=<host without www.>` where the host has a dot and is not an address, as the boot script's `set` does. */
export function cookieDomainOf(hostname: string): string {
  if (hostname.indexOf('.') > 0 && !/^[0-9.]+$/.test(hostname) && !hostname.includes(':'))
    return `;domain=${hostname.replace(/^www\./, '')}`;
  return '';
}
