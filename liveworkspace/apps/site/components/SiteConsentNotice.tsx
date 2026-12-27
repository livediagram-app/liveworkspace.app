'use client';

import { useEffect } from 'react';
import { pageConsentState } from '@liveworkspace/attribution/consent';
import { ConsentNotice } from '@liveworkspace/ui/consent';
import { rememberAccountTelemetry } from '@/lib/consent';
import { useSession } from '@/lib/session';

// The cookie choice in the site's bottom-left corner (liveworkspace/docs/specs/010-site/site.md "The header"). Signed in, the
// account's events setting is read (one read, shared with the Settings panel) while something could still be kept:
// off, the notice goes and nothing is kept (lib/consent.ts). `account` is false on the sign-in pages, which don't ask
// who is signed in.
export function SiteConsentNotice({ account = true }: { account?: boolean }) {
  return (
    <>
      {account ? <AccountTelemetryCheck /> : null}
      <ConsentNotice />
    </>
  );
}

// The settings store, fetched only for someone signed in: the header is on every page, and a visitor's carried the
// store, the account API and every error's words for a read it never makes
// (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits").
const loadSettingsStore = () => import('@/lib/app-settings');

// The `all` scope is every app's, so any app's read returns it.
const SHARED_SCOPE_APP = 'livediagram.app';

function AccountTelemetryCheck() {
  const session = useSession();
  const signedIn = session.state === 'in';
  useEffect(() => {
    if (!signedIn) return;
    const state = pageConsentState();
    // Declined or already off: nothing is kept, so there is nothing to check.
    if (state === 'denied' || state === 'off') return;
    let live = true;
    void loadSettingsStore()
      .then(({ settingsStore }) => settingsStore.loadApp(SHARED_SCOPE_APP))
      .then(
        (result) => {
          if (live && result.ok) {
            rememberAccountTelemetry(result.data.all.telemetryEnabled !== false);
          }
        },
        // Not fetched (offline): nothing is known, as after a failed read.
        () => {},
      );
    return () => {
      live = false;
    };
  }, [signedIn]);
  return null;
}
