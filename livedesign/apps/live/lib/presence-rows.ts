import { MAX_SELECTION_IDS } from '@livedesign/api-schema';
import {
  buildParticipantsByTab as participantsByTab,
  buildRemoteSelectionsByElement as remoteSelectionsByElement,
  type ParticipantsByTabInput,
} from '@liveworkspace/workbench/lib/presence-rows';
import {
  remoteSelectionOf as readRemoteSelection,
  type RemoteSelection,
} from '@liveworkspace/workbench/lib/remote-selection';
import {
  participantKey,
  statusFromIdleMs,
  type Participant,
} from '@liveworkspace/workbench/lib/identity';

// Who shows where in this design: the shared rows (@liveworkspace/workbench/lib/presence-rows), over this editor's
// participants.
export {
  buildLaserTrailRows,
  buildRemoteCursorRows,
  type RemoteSelector,
} from '@liveworkspace/workbench/lib/presence-rows';

/** The people on each tab. Shown where others can be: a shared design, a team's, or one an agent is in. */
export const buildParticipantsByTab = ({
  designShareable,
  designTeamId,
  ...input
}: Omit<ParticipantsByTabInput<Participant>, 'shareable' | 'teamId'> & {
  designShareable: boolean;
  designTeamId: string | null;
}): Map<string, Participant[]> =>
  participantsByTab(
    { ...input, shareable: designShareable, teamId: designTeamId },
    { keyOf: participantKey, statusOf: statusFromIdleMs },
  );

// A peer's `select` op as the badges and lock read it (@liveworkspace/workbench/lib/remote-selection: the whole
// selection holds), capped like the sender caps it.
export type { RemoteSelection };

export const remoteSelectionOf = (op: {
  elementId: string | null;
  tabId?: string;
  elementIds?: unknown;
}): RemoteSelection => readRemoteSelection(op, MAX_SELECTION_IDS);

export const buildRemoteSelectionsByElement = (
  remoteSelections: ReadonlyMap<string, RemoteSelection>,
  livePresenceById: ReadonlyMap<string, Participant>,
  selfId: string,
  activeTabId: string,
) =>
  remoteSelectionsByElement(remoteSelections, livePresenceById, selfId, activeTabId, {
    pictures: true,
  });
