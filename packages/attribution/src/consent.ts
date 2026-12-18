// The cookie choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Consent first", owner 2026-12-18, Work
// Tracker 1946): the first-touch cookie and the app's last-active-day stamp are kept only after the person accepts
// them. The choice itself is kept in `lw_consent`, a strictly necessary cookie on the site's registrable domain (bare
// and www. share it), `1` accepted and `0` declined. The boot script (boot-script.ts) reads it before the first paint
// and marks `<html data-lw-consent>`; the strip (@liveworkspace/ui/consent) writes it through chooseConsent.
//
// Every function here is safe where there is no document (a Worker, a server render): it does nothing there.

import { FIRST_TOUCH_COOKIE } from './first-touch';

/** The choice's cookie. */
export const CONSENT_COOKIE = 'lw_consent';

/** A year. */
export const CONSENT_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

/** The attribute on `<html>` the boot script sets and the strip's visibility follows. */
export const CONSENT_ATTRIBUTE = 'data-lw-consent';

/** Set on `<html>` while the strip is open again from Cookie settings. */
export const CONSENT_OPEN_ATTRIBUTE = 'data-lw-consent-open';

/** Set on `<html>` on a path where the strip never shows (an editor's embed). */
export const CONSENT_QUIET_ATTRIBUTE = 'data-lw-consent-quiet';

/** The function the boot script leaves on `window` to write the first touch it holds, once accepted. */
export const FIRST_TOUCH_COMMIT = '__lwFirstTouch';

/** The suffix of every app's last-active-day key (`livediagram:v2:last-active-day`). */
export const LAST_ACTIVE_DAY_SUFFIX = ':v2:last-active-day';

export type ConsentChoice = 'granted' | 'denied';

/** What the page knows: a choice, none yet (`ask`), or `off` where nothing is kept whatever is chosen (the browser asks
 *  sites not to track, or the person's events are off). */
export type ConsentState = ConsentChoice | 'ask' | 'off';

const hasDocument = () => typeof document !== 'undefined';

/** The choice in a Cookie header (or `document.cookie`), or null with none. */
export function readConsent(cookieHeader?: string): ConsentChoice | null {
  const header = cookieHeader ?? (hasDocument() ? document.cookie : '');
  for (const part of (header || '').split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0 || part.slice(0, eq).trim() !== CONSENT_COOKIE) continue;
    const value = part.slice(eq + 1).trim();
    if (value === '1') return 'granted';
    if (value === '0') return 'denied';
  }
  return null;
}

/** Whether the last-active-day stamp and the first touch may be kept in this browser. */
export function hasAnalyticsConsent(): boolean {
  return readConsent() === 'granted';
}

/** `; domain=<host without www.>` where the host has a dot and is not an address, as the boot script's `set` does. */
export function cookieDomainOf(hostname: string): string {
  if (hostname.indexOf('.') > 0 && !/^[0-9.]+$/.test(hostname) && !hostname.includes(':'))
    return `;domain=${hostname.replace(/^www\./, '')}`;
  return '';
}

function writeCookie(name: string, value: string, maxAge: number) {
  const { hostname, protocol } = window.location;
  const secure = protocol === 'https:' ? ';secure' : '';
  document.cookie = `${name}=${value};path=/;max-age=${maxAge};samesite=lax${secure}${cookieDomainOf(hostname)}`;
}

function deleteCookie(name: string) {
  // Both where the boot script writes it and on the host alone, so neither copy survives.
  writeCookie(name, '', 0);
  document.cookie = `${name}=;path=/;max-age=0`;
}

/** The state on `<html>`, as the boot script set it (null where it did not run: no telemetry in the build, a help
 *  page, a frame). */
export function pageConsentState(): ConsentState | null {
  if (!hasDocument()) return null;
  const value = document.documentElement.getAttribute(CONSENT_ATTRIBUTE);
  return value === 'granted' || value === 'denied' || value === 'ask' || value === 'off'
    ? value
    : null;
}

/** Deletes what Accept kept: the first-touch cookie and every app's last-active-day stamp on this origin. */
export function forgetAnalytics(): void {
  if (!hasDocument()) return;
  try {
    deleteCookie(FIRST_TOUCH_COOKIE);
  } catch {
    // A page that can't write cookies has none to forget.
  }
  try {
    const store = window.localStorage;
    const stale: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.endsWith(LAST_ACTIVE_DAY_SUFFIX)) stale.push(key);
    }
    for (const key of stale) store.removeItem(key);
  } catch {
    // Storage refused: nothing was kept there.
  }
}

/** The person chose. Accept writes the first touch the boot script holds (it checks the opt-out again first);
 *  Decline deletes what an earlier Accept kept. The strip closes either way. */
export function chooseConsent(choice: ConsentChoice): void {
  if (!hasDocument()) return;
  try {
    writeCookie(CONSENT_COOKIE, choice === 'granted' ? '1' : '0', CONSENT_MAX_AGE_SECONDS);
  } catch {
    // Unwritable: the choice holds for this page only.
  }
  const root = document.documentElement;
  // Where nothing may be kept, the page stays off whatever was chosen.
  if (root.getAttribute(CONSENT_ATTRIBUTE) !== 'off') root.setAttribute(CONSENT_ATTRIBUTE, choice);
  root.removeAttribute(CONSENT_OPEN_ATTRIBUTE);
  if (choice === 'granted') {
    const commit = (window as unknown as Record<string, (() => void) | undefined>)[
      FIRST_TOUCH_COMMIT
    ];
    if (typeof commit === 'function') commit();
  } else {
    forgetAnalytics();
  }
}

/** The person's events are off (known after the page loaded, such as a signed-in account's setting): nothing is
 *  kept and the strip is not shown. */
export function consentOff(): void {
  if (!hasDocument()) return;
  document.documentElement.setAttribute(CONSENT_ATTRIBUTE, 'off');
  forgetAnalytics();
}

/** Cookie settings: the strip again, showing the choice that stands. */
export function reopenConsent(): void {
  if (!hasDocument()) return;
  document.documentElement.setAttribute(CONSENT_OPEN_ATTRIBUTE, '1');
}

/** Closes the strip opened again without changing the choice. */
export function closeConsent(): void {
  if (!hasDocument()) return;
  document.documentElement.removeAttribute(CONSENT_OPEN_ATTRIBUTE);
}
