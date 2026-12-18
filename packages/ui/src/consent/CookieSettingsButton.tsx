'use client';

import { reopenConsent } from '@liveworkspace/attribution/consent';
import { rememberConsentOpener } from './focus';

// Cookie settings (liveworkspace/docs/specs/008-telemetry/telemetry.md "Changing it"): opens the cookie choice again
// in its corner, showing the choice that stands, and moves focus to it. Drawn in every public footer and in
// the privacy policy's cookie section, in the caller's link style (`className`).
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={(event) => {
        rememberConsentOpener(event.currentTarget);
        reopenConsent();
        // Fixed in its corner, so nothing scrolls: focus goes to the first button.
        document
          .querySelector<HTMLElement>('[data-lw-consent-notice] button')
          ?.focus({ preventScroll: true });
      }}
    >
      Cookie settings
    </button>
  );
}
