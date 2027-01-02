import { MAX_SELECTION_IDS } from '@livediagram/api-schema';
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

// Who shows where in this document: the shared rows (@liveworkspace/workbench/lib/presence-rows), over this editor's
// participants.
export {
  buildLaserTrailRows,
  buildRemoteCursorRows,
  type RemoteSelector,
} from '@liveworkspace/workbench/lib/presence-rows';

/** The people on each tab. Shown where others can be: a shared document, a team's, or one an agent is in. */
export const buildParticipantsByTab = ({
  documentShareable,
  documentTeamId,
  ...input
}: Omit<ParticipantsByTabInput<Participant>, 'shareable' | 'teamId'> & {
  documentShareable: boolean;
  documentTeamId: string | null;
}): Map<string, Participant[]> =>
  participantsByTab(
    { ...input, shareable: documentShareable, teamId: documentTeamId },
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
