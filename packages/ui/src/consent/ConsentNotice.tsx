'use client';

import { useSyncExternalStore, type KeyboardEvent } from 'react';
import {
  chooseConsent,
  closeConsent,
  CONSENT_ATTRIBUTE,
  CONSENT_OPEN_ATTRIBUTE,
  CONSENT_QUIET_ATTRIBUTE,
  pageConsentState,
  readConsent,
  type ConsentState,
} from '@liveworkspace/attribution/consent';
import { usePlatformOrigin } from '../PlatformLink';
import { consentCoveredNow, subscribeConsentCover } from './covered';
import { returnFocusFromConsent } from './focus';

// The cookie choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "The cookie choice", owner 2026-12-18: "B -
// but not obstructive", then "tiny and at the bottom of the site"). A small card floating in the bottom-left corner,
// out of the page's flow: it moves nothing, has no overlay, timer or nag, and never blocks the scroll or a click
// outside it. One short line and Privacy beside Accept and Decline, which are one style and one size, side by side.
//
// It sits below every menu, popover and dialog (`--z-chrome`), clear of the share rail (the middle of the right
// edge) and under the toasts (bottom centre, `--z-toast`). In an editor (`placement="editor"`) it is lifted clear of
// the bottom chrome: above the tab bar on a desktop, and above the tab bar and the corner's Undo, zoom and tools row on
// a phone (that row spans the width there). Never in an embed opened in its own tab (the boot script's
// `data-lw-consent-quiet`) or while the page is full screen.
//
// Whether it shows is the boot script's decision before the first paint (`<html data-lw-consent="ask">`, or
// `data-lw-consent-open` from Cookie settings), in CSS, so the server's markup is everyone's. A page whose boot script
// didn't run (the help centre) shows it only when Cookie settings opens it.

// This environment's Privacy Policy: a staging page's is staging's.
const PRIVACY_PATH = '/privacy#cookies-and-local-storage';

// Accept and Decline: the same quiet button, so neither is the easy one. The one in force is pressed (Cookie settings,
// Settings › Privacy); on a touch screen each reaches 44px tall (touch-target-y).
export const CONSENT_CHOICE_BUTTON =
  'relative touch-target-y inline-flex h-7 items-center justify-center rounded-md border border-slate-300 bg-white px-2.5 text-[13px] font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-slate-900 aria-pressed:bg-slate-900 aria-pressed:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:aria-pressed:border-slate-100 dark:aria-pressed:bg-slate-100 dark:aria-pressed:text-slate-900';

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

// Short on purpose: two lines on a phone, beside the buttons. The Privacy Policy says the rest.
const ASK = 'May a cookie note which link brought you here?';

function sentence(state: ConsentState): string {
  if (state === 'off') return 'Nothing is kept: your browser or settings ask us not to.';
  // Reopened, beside a third button (Keep my choice): short, so it stays the size of the first ask.
  if (state === 'granted') return 'You allowed the cookie.';
  if (state === 'denied') return 'You declined the cookie.';
  return ASK;
}

// Where it sits. A site: the corner, 16px in (12px on a phone, above the home indicator). An editor: lifted above
// the tab bar (56px), and on a phone (narrow, or a touch screen held sideways, the editors' `phone:`) above the
// corner row too (112px).
// Whole class names, so Tailwind finds them.
const PLACEMENT = {
  site: 'bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]',
  editor:
    'bottom-[calc(7rem+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] [@media(pointer:coarse)_and_(max-height:499px)]:bottom-[calc(7rem+env(safe-area-inset-bottom,0px))]',
} as const;

// Shown only while the page asks (and isn't quiet) or Cookie settings opened it; never full screen.
const SHOWS =
  'hidden [html[data-lw-consent-open]:not(:has(:fullscreen))_&]:flex [html[data-lw-consent=ask]:not([data-lw-consent-quiet]):not(:has(:fullscreen))_&]:flex';

const reopenedNow = () => document.documentElement.hasAttribute(CONSENT_OPEN_ATTRIBUTE);
// Read during render, so safe in a server render too (no document there).
const quietNow = () =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute(CONSENT_QUIET_ATTRIBUTE);
const never = () => false;
const unwatched = () => () => {};

export function ConsentNotice({ placement = 'site' }: { placement?: keyof typeof PLACEMENT }) {
  const state = useSyncExternalStore(subscribeConsent, readConsentState, serverConsentState);
  const reopened = useSyncExternalStore(subscribeConsent, reopenedNow, never);
  const origin = usePlatformOrigin();
  // Steps aside while a modal or an editor's sheet is up (covered.ts), watched only while it would show.
  const watching = reopened || (state === 'ask' && !quietNow());
  const covered = useSyncExternalStore(
    watching ? subscribeConsentCover : unwatched,
    watching ? consentCoveredNow : never,
    never,
  );
  const choose = (choice: 'granted' | 'denied') => {
    chooseConsent(choice);
    returnFocusFromConsent();
  };
  const close = () => {
    closeConsent();
    returnFocusFromConsent();
  };
  // Escape never chooses. It only closes the notice Cookie settings opened again, keeping the choice.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    if (!document.documentElement.hasAttribute(CONSENT_OPEN_ATTRIBUTE)) return;
    event.stopPropagation();
    close();
  };
  const chosen = state === 'granted' || state === 'denied';
  return (
    <section
      aria-label="Cookie choice"
      aria-live="polite"
      data-lw-consent-notice=""
      data-covered={covered ? '' : undefined}
      // Inline, so it wins over the visibility classes.
      style={covered ? { display: 'none' } : undefined}
      onKeyDown={onKeyDown}
      className={`${SHOWS} ${PLACEMENT[placement]} fixed inset-x-3 z-[var(--z-chrome)] animate-toast-in items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2 pr-2 pl-3 text-slate-700 shadow-lg shadow-slate-900/10 motion-reduce:animate-none sm:right-auto sm:left-4 sm:w-[22.5rem] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:shadow-black/40`}
    >
      <p className="min-w-0 flex-1 text-[13px] leading-[18px]">
        {sentence(state)}{' '}
        <a
          href={`${origin}${PRIVACY_PATH}`}
          className="font-medium text-slate-900 underline decoration-slate-400 underline-offset-2 hover:decoration-current dark:text-slate-100 dark:decoration-slate-500"
        >
          Privacy
        </a>
      </p>
      <div className="flex shrink-0 items-center gap-1.5">
        {state === 'off' ? (
          <button type="button" onClick={close} className={CONSENT_CHOICE_BUTTON}>
            Close
          </button>
        ) : (
          <>
            <button
              type="button"
              aria-pressed={chosen ? state === 'granted' : undefined}
              onClick={() => choose('granted')}
              className={CONSENT_CHOICE_BUTTON}
            >
              Accept
            </button>
            <button
              type="button"
              aria-pressed={chosen ? state === 'denied' : undefined}
              onClick={() => choose('denied')}
              className={CONSENT_CHOICE_BUTTON}
            >
              Decline
            </button>
            {chosen ? (
              <button
                type="button"
                aria-label="Keep my choice"
                onClick={close}
                className="relative touch-target inline-flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className="size-3.5 fill-none stroke-current"
                >
                  <path d="M4 4l8 8M12 4l-8 8" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
