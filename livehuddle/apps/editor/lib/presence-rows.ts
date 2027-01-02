import { avatarGlideMs } from '@livehuddle/avatar/relay';
import type { AccessLevel, AvatarPresence } from '@livehuddle/api-schema';
import { MAX_SELECTION_IDS } from '@livehuddle/api-schema';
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

/**
 * The peers with a character on the active tab, as a key that changes only when one appears or goes (sorted ids, one
 * per line), so the cursor layer can read it from the avatar store without rendering for a step. A peer whose tab
 * focus moved on left their last packet behind and has no character here (buildRemoteAvatarRows' rule).
 */
export function walkerKey(
  remoteAvatars: ReadonlyMap<string, { tabId: string } | null | undefined>,
  activeId: string,
  tabFocus?: ReadonlyMap<string, string>,
): string {
  const ids: string[] = [];
  for (const [id, entry] of remoteAvatars) {
    if (!entry || entry.tabId !== activeId) continue;
    const focus = tabFocus?.get(id);
    if (focus !== undefined && focus !== entry.tabId) continue;
    ids.push(id);
  }
  return ids.sort().join('\n');
}

// Peer Avatar-mode characters to draw (docs/specs/008-canvas/avatar-mode.md), joined with presence so each
// one carries a live name + colour (the wire packet carries neither). Same
// filters as cursors: never yourself, only the active tab, only participants
// still in the room.
/** A peer's walking character as the canvas draws it. */
export type RemoteAvatarRow = {
  id: string;
  name: string;
  color: string;
  avatar: AvatarPresence;
  glideMs: number;
  role?: AccessLevel;
};

export function buildRemoteAvatarRows(
  remoteAvatars: Map<string, { tabId: string; avatar: AvatarPresence; gapMs?: number }>,
  livePresenceById: Map<string, Participant>,
  selfId: string,
  activeId: string,
  // Each peer's tab from the tab bar's presence. Travel keeps Avatar mode across tabs (avatar-mode.md "Changing
  // tab"), so a peer who rode away leaves their last packet behind on this tab: it is dropped once their tab moved.
  tabFocus?: ReadonlyMap<string, string>,
): RemoteAvatarRow[] {
  const rows: RemoteAvatarRow[] = [];
  // A peer glides to each move over the time since their last one arrived (docs/specs/008-canvas/avatar-mode.md
  // "A peer's steps glide, in every room"). The roster holds the peers; the room holds us too.
  const roomSize = livePresenceById.size + 1;
  for (const [id, entry] of remoteAvatars) {
    if (id === selfId) continue;
    if (entry.tabId !== activeId) continue;
    const focus = tabFocus?.get(id);
    if (focus !== undefined && focus !== entry.tabId) continue;
    const p = livePresenceById.get(id);
    if (!p) continue;
    const row: RemoteAvatarRow = {
      id,
      name: p.name,
      color: p.color,
      avatar: entry.avatar,
      glideMs: avatarGlideMs(roomSize, entry.gapMs),
    };
    // Their share role, from the room's stamp: a game piece seats only an Editor or a Participant as a player
    // (docs/specs/009-elements/social-pieces.md "A game").
    if (p.role) row.role = p.role;
    rows.push(row);
  }
  return rows;
}
