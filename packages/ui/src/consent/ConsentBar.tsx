'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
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
// In an editor it is the first thing in the page too (owner, 2026-12-18), and its measured height goes to
// `--lw-consent-h` on `<html>`, which the editor's frame gives up while it shows (consent-frame.css). Never in an embed
// opened in its own tab (the boot script's `data-lw-consent-quiet`) or while the page is full screen.
//
// Whether it shows is the boot script's decision before the first paint (`<html data-lw-consent="ask">`, or
// `data-lw-consent-open` from Cookie settings), in CSS, so the server's markup is everyone's and nothing moves after
// load. A page whose boot script didn't run (the help centre) shows it only when Cookie settings opens it.

const PRIVACY_HREF = `${PLATFORM_SITE.url}/privacy#cookies-and-local-storage`;

// Accept and Decline: the same quiet button, so neither is the easy one.
// On a phone the two stack, so each is 30px tall with no pad that would reach into the other; wider, side by side,
// each reaches 44px vertically (touch-target-y).
export const CONSENT_CHOICE_BUTTON =
  'relative sm:touch-target-y inline-flex h-7.5 justify-center sm:h-7 items-center rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';

export function subscribeConsent(change: () => void) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [CONSENT_ATTRIBUTE, CONSENT_OPEN_ATTRIBUTE],
  });
  return () => observer.disconnect();
}

// The page's state as the boot script set it, else the choice in the cookie (a page without the boot script), else
// the question. The server's markup is the question; CSS hides it where there is an answer.
export const readConsentState = (): ConsentState => pageConsentState() ?? readConsent() ?? 'ask';
export const serverConsentState = (): ConsentState => 'ask';

// Short on purpose (one line on a desktop, a phone's few lines beside its buttons): the Privacy Policy says the rest.
const ASK = 'May we keep a cookie to count which links bring people here? Nothing that names you.';

function sentence(state: ConsentState): string {
  if (state === 'off') return 'Nothing is kept here: your browser or your settings ask us not to.';
  if (state === 'granted')
    return 'You accepted a cookie that counts which links bring people here. Nothing that names you.';
  if (state === 'denied') return 'You declined: nothing is kept about which link brought you here.';
  return ASK;
}

// The strip's own frame: the header's container by default (a marketing page's SiteHeader), the caller's to line up
// with another (liveworkspace.app's wider header, an editor's full-width toolbar).
const FRAME = 'mx-auto max-w-6xl px-4 sm:px-6';

export function ConsentBar({ frame = FRAME }: { frame?: string }) {
  const state = useSyncExternalStore(subscribeConsent, readConsentState, serverConsentState);
  const bar = useRef<HTMLElement>(null);
  // Its height for the editor's frame: 0 while hidden.
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--lw-consent-h', `${el.offsetHeight}px`),
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--lw-consent-h');
    };
  }, []);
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
      ref={bar}
      aria-label="Cookie choice"
      data-lw-consent-bar=""
      className="hidden border-b border-slate-200 bg-white text-slate-700 [html[data-lw-consent-open]:not(:has(:fullscreen))_&]:block [html[data-lw-consent=ask]:not([data-lw-consent-quiet]):not(:has(:fullscreen))_&]:block dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
    >
      {/* A phone: the words beside Accept and Decline stacked (about 72px); wider, one slim line (about 36px). */}
      <div
        className={`${frame} grid grid-cols-[1fr_auto] items-center gap-x-3 py-1 sm:flex sm:gap-x-4`}
      >
        <p className="min-w-0 text-sm leading-5 sm:flex-1">
          {sentence(state)}{' '}
          <a
            href={PRIVACY_HREF}
            className="font-medium text-slate-900 underline underline-offset-2 dark:text-slate-100"
          >
            Privacy Policy
          </a>
        </p>
        <div className="flex shrink-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
          {state === 'off' ? (
            <button type="button" onClick={close} className={CONSENT_CHOICE_BUTTON}>
              Close
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => choose('granted')}
                className={CONSENT_CHOICE_BUTTON}
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => choose('denied')}
                className={CONSENT_CHOICE_BUTTON}
              >
                Decline
              </button>
              {state === 'ask' ? null : (
                <button
                  type="button"
                  onClick={close}
                  className="relative sm:touch-target-y inline-flex h-7.5 justify-center sm:h-7 items-center rounded-md px-2 text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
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
