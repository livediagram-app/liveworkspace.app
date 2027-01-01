// Derived presence rows for the editor render, lifted out of
// useEditorState. Wraps the pure builders in lib/presence-rows with
// the memoisation + the live state they join over (usePresenceState
// values, the active tab). Pure derivation:
// no handlers, no setters, nothing here mutates state.

import { useMemo } from 'react';
import {
  useLocalBesideTab,
  useRemoteBesideTabs,
} from '@liveworkspace/workbench/lib/split-presence';
import type { Tab } from '@livesites/design';
import type { Participant } from '@liveworkspace/workbench/lib/identity';
import { useOwnPicture } from '@/lib/own-picture';
import type { PresenceClock } from './usePresenceState';
import type { AgentPresence } from '@livesites/api-schema';
import { foldAgentPresence } from '@liveworkspace/workbench/lib/agent-presence-rows';
import { buildParticipantsByTab, buildRemoteCursorRows } from '@/lib/presence-rows';
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';

type PresenceRowsDeps = {
  siteShareable: boolean;
  siteTeamId: string | null;
  activeId: string;
  selfParticipant: Participant;
  tabs: Tab[];
  // Everything below comes from usePresenceState.
  livePresence: Participant[];
  // Agents present in the room (docs/specs/024-agents/agent-presence.md), folded into the tab rows.
  liveAgents: AgentPresence[];
  presenceClock: PresenceClock;
  remoteTabFocus: Map<string, string>;
  remoteCursors: Map<string, { tabId: string; x: number; y: number } | null>;
};

export function usePresenceRows(deps: PresenceRowsDeps) {
  const {
    siteShareable,
    siteTeamId,
    activeId,
    selfParticipant,
    tabs,
    livePresence,
    liveAgents,
    presenceClock,
    remoteTabFocus,
    remoteCursors,
  } = deps;

  const livePresenceById = useMemo(
    () => new Map(livePresence.map((p) => [p.id, p] as const)),
    [livePresence],
  );
  // Group participants by the tab they're currently focused on, so
  // each TabBar entry can render the right avatar dots. Always
  // includes the local participant on their active tab; that way
  // the feature is visible even for solo / unshared sessions, and
  // remote peers see their own dot pop onto the tab they switch to
  // before any pointer movement. Remote entries come from the
  // tab-focus RoomOp; only those whose sender is still present
  // (livePresence has them) survive.
  //
  // Status is per-viewer: a participant on the viewer's active tab
  // is 'online' (green ring), a participant on any other tab is
  // 'away' (orange ring). Cheap signal that someone's not where you
  // are right now without leaving the TabBar.
  //
  // Statuses derive from the presence clock (usePresenceState): its tick moves idle peers to away, and a
  // returning peer's first op moves them back at once.
  // Agents fold in after (docs/specs/024-agents/agent-presence.md "In the editor"): their status lines on their
  // owners' rows, or rows of their own; a personal site's stack shows while one is present.
  // Side by side (docs/specs/007-editor/split-view.md "Presence"): the tab in each person's other pane.
  const remoteBesideTabs = useRemoteBesideTabs();
  const selfBesideTabId = useLocalBesideTab();
  // Our own entry shows our Google picture to us whatever the switch says: it is our screen.
  const ownPicture = useOwnPicture().picture;
  const shownSelf = useMemo(
    () => (ownPicture ? { ...selfParticipant, picture: ownPicture } : selfParticipant),
    [ownPicture, selfParticipant],
  );
  const sharedSpace = useSharedSpace(siteTeamId);
  const participantsByTab = foldAgentPresence({
    participantsByTab: buildParticipantsByTab({
      siteShareable,
      siteTeamId: sharedSpace,
      agentsPresent: liveAgents.length > 0,
      activeId,
      selfParticipant: shownSelf,
      tabs,
      remoteTabFocus,
      remoteBesideTabs,
      selfBesideTabId,
      livePresence,
      livePresenceById,
      lastSeen: presenceClock.lastSeen,
      now: presenceClock.now,
    }),
    agents: liveAgents,
    tabIds: tabs.map((tab) => tab.id),
    now: presenceClock.now,
  });
  // Cursor rows joined with presence so we get a fresh colour + name on
  // every render and don't have to denormalise them into each `cursor`
  // op payload. Filter to the active tab so cursors of teammates
  // looking at a different tab don't bleed onto this one.
  const remoteCursorRows = useMemo(
    () => buildRemoteCursorRows(remoteCursors, livePresenceById, selfParticipant.id, activeId),
    [remoteCursors, livePresenceById, selfParticipant.id, activeId],
  );
  return { participantsByTab, remoteCursorRows };
}
