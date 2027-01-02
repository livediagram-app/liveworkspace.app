import { type ChangesetRoomOp } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import {
  createChangesetFeed,
  type ChangesetFeedOptions,
} from '@liveworkspace/workbench/hooks/collab/useChangesetFeed';
import { sideOf } from '@liveworkspace/workbench/lib/away-edits';
import { apiListChangesets, apiRevertChangeset } from '@/lib/api-client';
import { changesetToast } from './changeset-toast';
import { remoteRoomOp } from './room-op-apply';
import { foldRemoteOpIntoBaseline, type SaveBaselineRefs } from './save-baseline';

// This editor's binding of the shared changeset feed (docs/specs/024-agents/agent-changesets.md "In the editor";
// @liveworkspace/workbench/hooks/collab/useChangesetFeed).
const useFeed = createChangesetFeed({
  listChangesets: (selfId, siteId, shareCode) => apiListChangesets(selfId, siteId, shareCode),
  revertChangeset: (selfId, siteId, changesetId, shareCode) =>
    apiRevertChangeset(selfId, siteId, changesetId, shareCode),
  remoteOp: (op: ChangesetRoomOp, baseline: SaveBaselineRefs) =>
    remoteRoomOp(op, baseline.tabs.current, sideOf()),
  foldIntoBaseline: (baseline, op) => foldRemoteOpIntoBaseline(baseline, op),
  toast: changesetToast,
  // A site's page outlines nobody's changes.
  reveals: null,
  isOwnVersionWrite: null,
});

export function useChangesetFeed({
  siteId,
  ...opts
}: Omit<ChangesetFeedOptions<Tab, SaveBaselineRefs>, 'itemId' | 'readBox'> & {
  siteId: string | null;
}) {
  const { receiveChangeset, checkSinceLoad } = useFeed({ ...opts, itemId: siteId, readBox: null });
  return { receiveChangeset, checkSinceLoad };
}
