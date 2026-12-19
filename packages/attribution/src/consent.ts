// The cookie choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Consent first", owner 2026-12-18, Work
// Tracker 1946): the first-touch cookie and the app's last-active-day stamp are kept only after the person accepts
// them. The choice itself is kept in `lw_consent`, a strictly necessary cookie on the site's registrable domain (bare
// and www. share it), `1` accepted and `0` declined. The boot script (boot-script.ts) reads it before the first paint
// and marks `<html data-lw-consent>`; the notice (@liveworkspace/ui/consent) writes it through chooseConsent.
//
// The browser side, its own entry (`@liveworkspace/attribution/consent`) so a Worker never loads it. Every function
// here is still safe where there is no document (a server render): it does nothing there.

import { FIRST_TOUCH_COOKIE } from './first-touch';
import {
  CONSENT_ATTRIBUTE,
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  CONSENT_OPEN_ATTRIBUTE,
  cookieDomainOf,
  FIRST_TOUCH_COMMIT,
  LAST_ACTIVE_DAY_SUFFIX,
  type ConsentChoice,
  type ConsentState,
} from './consent-keys';

export * from './consent-keys';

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

/** Whether the last-active-day stamp and the first touch may be kept in this browser: accepted, and the person's
 *  events opt-out (the page marked `off`: the browser's signal, the app's preferences or the signed-in account's
 *  setting) not on, which wins over an earlier Accept (telemetry.md "Consent first"). */
export function hasAnalyticsConsent(): boolean {
  return readConsent() === 'granted' && pageConsentState() !== 'off';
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
 *  Decline deletes what an earlier Accept kept. The notice closes either way. */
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
 *  kept and the notice is not shown. */
export function consentOff(): void {
  if (!hasDocument()) return;
  document.documentElement.setAttribute(CONSENT_ATTRIBUTE, 'off');
  forgetAnalytics();
}

/** Cookie settings: the notice again, showing the choice that stands. */
export function reopenConsent(): void {
  if (!hasDocument()) return;
  document.documentElement.setAttribute(CONSENT_OPEN_ATTRIBUTE, '1');
}

/** Closes the notice opened again without changing the choice. */
export function closeConsent(): void {
  if (!hasDocument()) return;
  document.documentElement.removeAttribute(CONSENT_OPEN_ATTRIBUTE);
}
