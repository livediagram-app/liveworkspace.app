'use client';

import { useSyncExternalStore } from 'react';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import {
  chooseConsent,
  closeConsent,
  CONSENT_ATTRIBUTE,
  CONSENT_OPEN_ATTRIBUTE,
  pageConsentState,
  readConsent,
  type ConsentState,
} from '@liveworkspace/attribution';
import { returnFocusFromConsent } from './focus';

// The cookie choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Consent first", owner 2026-12-18: "B - but
// not obstructive"), drawn above a public page's header. A strip in the page's flow, never over it: it takes its own
// height, scrolls away with the page and never blocks a click or the scroll. No overlay, no timer, no nag; Accept and
// Decline are one style and one size, side by side.
//
// Whether it shows is the boot script's decision before the first paint (`<html data-lw-consent="ask">`, or
// `data-lw-consent-open` from Cookie settings), in CSS, so the server's markup is everyone's and nothing moves after
// load. A page whose boot script didn't run (the help centre) shows it only when Cookie settings opens it.

const PRIVACY_HREF = `${PLATFORM_SITE.url}/privacy#cookies-and-local-storage`;

// Accept and Decline: the same quiet button, so neither is the easy one.
const CHOICE =
  'relative touch-target-y inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';

function subscribe(change: () => void) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [CONSENT_ATTRIBUTE, CONSENT_OPEN_ATTRIBUTE],
  });
  return () => observer.disconnect();
}

// The page's state as the boot script set it, else the choice in the cookie (a page without the boot script), else
// the question. The server's markup is the question; CSS hides it where there is an answer.
const readState = (): ConsentState => pageConsentState() ?? readConsent() ?? 'ask';
const serverState = (): ConsentState => 'ask';

const WHAT =
  'one cookie saying which link or search first brought you here, and a note of the last day you visited, to count which channels bring people. No ads, nothing shared, nothing that names you.';

function sentence(state: ConsentState): string {
  if (state === 'off')
    return 'Nothing is kept on this site: your browser asks sites not to track, or your events are turned off.';
  if (state === 'granted') return `You accepted: we keep ${WHAT}`;
  if (state === 'denied')
    return 'You declined: nothing is kept about where you came from or when you last visited.';
  return `May we keep ${WHAT.replace('. No ads', '? No ads')}`;
}

export function ConsentBar() {
  const state = useSyncExternalStore(subscribe, readState, serverState);
  const choose = (choice: 'granted' | 'denied') => {
    chooseConsent(choice);
    returnFocusFromConsent();
  };
  const close = () => {
    closeConsent();
    returnFocusFromConsent();
  };
  return (
    <section
      aria-label="Cookie choice"
      data-lw-consent-bar=""
      className="hidden border-b border-slate-200 bg-white text-slate-700 [html[data-lw-consent-open]_&]:block [html[data-lw-consent=ask]_&]:block dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <p className="min-w-0 flex-1 basis-80 text-sm">
          {sentence(state)}{' '}
          <a
            href={PRIVACY_HREF}
            className="font-medium text-slate-900 underline underline-offset-2 dark:text-slate-100"
          >
            Privacy Policy
          </a>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {state === 'off' ? (
            <button type="button" onClick={close} className={CHOICE}>
              Close
            </button>
          ) : (
            <>
              <button type="button" onClick={() => choose('granted')} className={CHOICE}>
                Accept
              </button>
              <button type="button" onClick={() => choose('denied')} className={CHOICE}>
                Decline
              </button>
              {state === 'ask' ? null : (
                <button
                  type="button"
                  onClick={close}
                  className="relative touch-target-y inline-flex h-8 items-center rounded-md px-2 text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  Keep my choice
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
