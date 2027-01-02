// Offline for the Explorer on liveplanner's own address (liveworkspace/docs/specs/004-index/one-explorer.md "The Explorer on each
// app's address"): the plans kept only in this browser live in IndexedDB, which the Explorer page does not read, so
// the store keeps the shared list of them (@liveworkspace/explorer/this-browser). Each write notes its record
// (offline-store.ts), and the id cache's one read of every record per page load rebuilds it (offline-ids.ts). Both
// keep each plan's preview too (offline-preview-keeper.ts, docs/specs/013-workspace/explorer-home.md "Previews"):
// a write draws it again once it settles, the page load draws any that is missing or stale.

import {
  thisBrowserPublisher,
  type OfflineWriteOutcome,
} from '@liveworkspace/explorer/this-browser';
import { inboxSnapshot } from './inbox-snapshot';
import { localOpensOf } from '@liveworkspace/workbench/lib/offline/local-opens';
import type { OfflineProjectRecord } from './offline-store';
import { backfillPreviews, forgetPreview, schedulePreview } from './offline-preview-keeper';

const list = thisBrowserPublisher<OfflineProjectRecord>(
  'liveplanner',
  (opens) => localOpensOf(opens)?.lastOpenedAt ?? null,
  // Each write may change the Inbox's rows too: the snapshot is worked out again once the store is quiet.
  () => inboxSnapshot.schedule(),
);

export function publishThisBrowser(recs: readonly OfflineProjectRecord[]): void {
  list.publish(recs);
  void backfillPreviews(recs).catch(() => undefined);
}

export function noteThisBrowser(
  id: string,
  after: OfflineWriteOutcome<OfflineProjectRecord>,
): void {
  list.note(id, after);
  if (after === 'delete') forgetPreview(id);
  else if (after) schedulePreview(id);
}
