'use client';

import { useEffect } from 'react';
import { pageConsentState } from '@liveworkspace/attribution';
import { ConsentBar } from '@liveworkspace/ui/consent';
import { settingsStore } from '@/lib/app-settings';
import { rememberAccountTelemetry } from '@/lib/consent';
import { useSession } from '@/lib/session';

// The cookie choice above the site's header (liveworkspace/docs/specs/010-site/site.md "The header"). Signed in, the
// account's events setting is read (one read, shared with the Settings panel) while something could still be kept:
// off, the strip goes and nothing is kept (lib/consent.ts). `account` is false on the sign-in pages, which don't ask
// who is signed in.
export function SiteConsentBar({ account = true }: { account?: boolean }) {
  return (
    <>
      {account ? <AccountTelemetryCheck /> : null}
      {/* The header's own container, so the strip's edges line up with the logo and the menus. */}
      <ConsentBar frame="mx-auto max-w-7xl px-4 sm:px-6" />
    </>
  );
}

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
    void settingsStore.loadApp(SHARED_SCOPE_APP).then((result) => {
      if (live && result.ok) rememberAccountTelemetry(result.data.all.telemetryEnabled !== false);
    });
    return () => {
      live = false;
    };
  }, [signedIn]);
  return null;
}
