import { type ChangesetRoomOp } from '@liveplanner/api-schema';
import type { Tab } from '@liveplanner/project';
import { createRevealStore } from '@liveworkspace/workbench/lib/changeset-reveals';
import { revealAgentChangeset } from '@liveworkspace/workbench/hooks/collab/usePeerEditReveals';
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
  listChangesets: (selfId, projectId, shareCode) => apiListChangesets(selfId, projectId, shareCode),
  revertChangeset: (selfId, projectId, changesetId, shareCode) =>
    apiRevertChangeset(selfId, projectId, changesetId, shareCode),
  remoteOp: (op: ChangesetRoomOp, baseline: SaveBaselineRefs) =>
    remoteRoomOp(op, baseline.tabs.current, sideOf()),
  foldIntoBaseline: (baseline, op) => foldRemoteOpIntoBaseline(baseline, op),
  toast: changesetToast,
  reveals: { createStore: createRevealStore, reveal: revealAgentChangeset },
  isOwnVersionWrite: null,
});

export function useChangesetFeed({
  projectId,
  ...opts
}: Omit<ChangesetFeedOptions<Tab, SaveBaselineRefs>, 'itemId'> & {
  projectId: string | null;
  readBox: NonNullable<ChangesetFeedOptions<Tab, SaveBaselineRefs>['readBox']>;
}) {
  return useFeed({ ...opts, itemId: projectId });
}
