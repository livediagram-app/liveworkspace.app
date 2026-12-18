'use client';

import type { AppName } from '@liveworkspace/sites';
import { GateDialog } from '../gate/GateDialog';

/** What a tool's gate hands the shared Sync screen: what asked, the app's sync, and Sign In in its place for a guest on
 *  an item stored on our servers. */
export type SyncGateDialogProps = {
  app: AppName;
  /** What asked, as its name reads: "Share This Canvas", "Automations". */
  tool: string;
  onSyncToCloud: () => Promise<void>;
  ready?: boolean;
  /** A guest on an item stored on our servers signs in instead of syncing: the Sign In screen, back to here. */
  signInHref?: string | undefined;
  /** A failed sync in the app's own words. */
  describeFailure?: (error: unknown) => string;
  onClose: () => void;
};

// A dialog an item kept Offline opens before a tool can work (each app's offline-mode.md "Sharing a document kept
// Offline"; liveworkspace/docs/specs/018-automations/automations.md "Who may do what"): the shared Sync screen
// (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md), or the Sign In screen for a guest on a stored
// item. The sync converts the open item in place, with no reload, and whoever opened the gate swaps it for the tool as
// the item stops being offline. One screen for every editor and every tool (Thomas, 2026-12-18).
export function SyncGateDialog({
  app,
  tool,
  onSyncToCloud,
  ready = true,
  signInHref,
  describeFailure,
  onClose,
}: SyncGateDialogProps) {
  return signInHref ? (
    <GateDialog kind="sign_in" app={app} tool={tool} signInHref={signInHref} onClose={onClose} />
  ) : (
    <GateDialog
      kind="sync"
      app={app}
      tool={tool}
      onSync={onSyncToCloud}
      ready={ready}
      {...(describeFailure ? { describeFailure } : {})}
      onClose={onClose}
    />
  );
}
