import { MAX_SELECTION_IDS } from '@liveplanner/api-schema';
import {
  buildParticipantsByTab as participantsByTab,
  buildRemoteSelectionsByElement as remoteSelectionsByElement,
  type ParticipantsByTabInput,
} from '@liveworkspace/workbench/lib/presence-rows';
import {
  remoteSelectionOf as readRemoteSelection,
  type RemoteSelection,
} from '@liveworkspace/workbench/lib/remote-selection';
import { participantKey, statusFromIdleMs, type Participant } from './identity';

// Who shows where in this project: the shared rows (@liveworkspace/workbench/lib/presence-rows), over this editor's
// participants.
export {
  buildRemoteCursorRows,
  type RemoteSelector,
} from '@liveworkspace/workbench/lib/presence-rows';

/** The people on each tab. Shown where others can be: a shared project, a team's, or one an agent is in. */
export const buildParticipantsByTab = ({
  projectShareable,
  projectTeamId,
  ...input
}: Omit<ParticipantsByTabInput<Participant>, 'shareable' | 'teamId'> & {
  projectShareable: boolean;
  projectTeamId: string | null;
}): Map<string, Participant[]> =>
  participantsByTab(
    { ...input, shareable: projectShareable, teamId: projectTeamId },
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
    pictures: false,
  });
