'use client';

import { useSyncExternalStore } from 'react';
import { chooseConsent } from '@liveworkspace/attribution/consent';
import {
  CONSENT_CHOICE_BUTTON,
  readConsentState,
  serverConsentState,
  subscribeConsent,
} from './ConsentNotice';

// Settings › Privacy › Cookie Choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Changing it"): the choice
// that stands, changed in place. Accept and Decline are the notice's own buttons, the one in force pressed; where
// nothing is kept (the browser asks sites not to track, or the events are off), it says so instead.
export function CookieChoiceControl() {
  const state = useSyncExternalStore(subscribeConsent, readConsentState, serverConsentState);
  if (state === 'off')
    return <span className="text-sm text-slate-600 dark:text-slate-400">Nothing is kept</span>;
  return (
    <div role="group" aria-label="Cookie choice" className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        aria-pressed={state === 'granted'}
        onClick={() => chooseConsent('granted')}
        className={CONSENT_CHOICE_BUTTON}
      >
        Accept
      </button>
      <button
        type="button"
        aria-pressed={state === 'denied'}
        onClick={() => chooseConsent('denied')}
        className={CONSENT_CHOICE_BUTTON}
      >
        Decline
      </button>
    </div>
  );
}
