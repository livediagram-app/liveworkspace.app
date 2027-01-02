import { MAX_SELECTION_IDS } from '@livedocuments/api-schema';
import {
  buildParticipantsByTab as participantsByTab,
  buildRemoteSelectionsByElement as remoteSelectionsByElement,
  type ParticipantsByTabInput,
  type RemoteSelector,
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

// One empty map for every presented render, so the canvas's memoised element rows keep their props.
const NO_REMOTE_SELECTIONS: Map<string, RemoteSelector[]> = new Map();

// The remote selections a canvas draws: none on a presented slide (docs/specs/012-collaboration/presentation-mode.md
// "Presenting broadcasts nothing"), where an outline, a badge and a recoloured border would show on a projector as
// another person's cursor would; the selection lock there has nothing to guard, since nothing on a slide changes.
export function shownRemoteSelections(
  byElement: Map<string, RemoteSelector[]>,
  presenting: boolean,
): Map<string, RemoteSelector[]> {
  return presenting ? NO_REMOTE_SELECTIONS : byElement;
}
