import { type ChangesetRoomOp } from '@livedocuments/api-schema';
import type { Tab } from '@livedocuments/document';
import { createRevealStore } from '@liveworkspace/workbench/lib/changeset-reveals';
import { revealAgentChangeset } from '@liveworkspace/workbench/hooks/collab/usePeerEditReveals';
import {
  createChangesetFeed,
  type ChangesetFeedOptions,
} from '@liveworkspace/workbench/hooks/collab/useChangesetFeed';
import { sideOf } from '@liveworkspace/workbench/lib/away-edits';
import { apiListChangesets, apiRevertChangeset } from '@/lib/api-client';
import { isOwnVersionWrite } from '@/lib/own-version-writes';
import { changesetToast } from './changeset-toast';
import { remoteRoomOp } from './room-op-apply';
import { foldRemoteOpIntoBaseline, type SaveBaselineRefs } from './save-baseline';

// This editor's binding of the shared changeset feed (docs/specs/024-agents/agent-changesets.md "In the editor";
// @liveworkspace/workbench/hooks/collab/useChangesetFeed).
const useFeed = createChangesetFeed({
  listChangesets: (selfId, documentId, shareCode) =>
    apiListChangesets(selfId, documentId, shareCode),
  revertChangeset: (selfId, documentId, changesetId, shareCode) =>
    apiRevertChangeset(selfId, documentId, changesetId, shareCode),
  remoteOp: (op: ChangesetRoomOp, baseline: SaveBaselineRefs) =>
    remoteRoomOp(op, baseline.tabs.current, sideOf()),
  foldIntoBaseline: (baseline, op) => foldRemoteOpIntoBaseline(baseline, op),
  toast: changesetToast,
  reveals: { createStore: createRevealStore, reveal: revealAgentChangeset },
  isOwnVersionWrite,
});

export function useChangesetFeed({
  documentId,
  ...opts
}: Omit<ChangesetFeedOptions<Tab, SaveBaselineRefs>, 'itemId'> & {
  documentId: string | null;
  readBox: NonNullable<ChangesetFeedOptions<Tab, SaveBaselineRefs>['readBox']>;
}) {
  return useFeed({ ...opts, itemId: documentId });
}
