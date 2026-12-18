'use client';

// The gate before the Automations screen (liveworkspace/docs/specs/018-automations/automations.md "Who may do what"):
// rules and schedules run on our servers for an Editor, even while nobody has the item open. An item kept Offline
// syncs first, a guest on a server item signs in first (back to this item with the screen open, `?automations=1`),
// both through the shared Sync and Sign In screens (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md).
// Once synced, or signed in, the host swaps the gate for the screen. The app loads it with its own chunk the first time.

import type { AppName } from '@liveworkspace/sites';
import { SyncGateDialog } from '@liveworkspace/workbench/components/dialogs/SyncGateDialog';
import { AUTOMATIONS_PARAM } from './automations-gate';
import type { AutomationsGate } from './AutomationsHost';

/** Where a guest signs in: back to this very page (its share code and tab kept), the screen asked open. `signIn`:
 *  the app's sign-in address for a path to come back to. */
export function automationsSignInHref(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
  signIn: (returnTo: string) => string,
): string {
  const search = new URLSearchParams(location.search);
  search.set(AUTOMATIONS_PARAM, '1');
  return signIn(`${location.pathname}?${search.toString()}${location.hash}`);
}

export function AutomationsSyncGate({
  gate,
  onClose,
  app,
  signIn,
  describeFailure,
}: {
  gate: AutomationsGate;
  onClose: () => void;
  app: AppName;
  signIn: (returnTo: string) => string;
  /** A failed sync in the app's own words. */
  describeFailure?: (error: unknown) => string;
}) {
  return (
    <SyncGateDialog
      app={app}
      tool="Automations"
      onSyncToCloud={gate.kind === 'sync' ? gate.sync : async () => {}}
      ready={gate.kind === 'sync' ? gate.ready : true}
      signInHref={
        gate.kind === 'sign_in' ? automationsSignInHref(window.location, signIn) : undefined
      }
      {...(describeFailure ? { describeFailure } : {})}
      onClose={onClose}
    />
  );
}
