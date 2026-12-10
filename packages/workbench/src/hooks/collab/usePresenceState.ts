'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LaserPoint } from '../../lib/laser-buffer';
import type { RemoteViewport } from './useFollowMe';
import { createStateStore } from '../../lib/state-store';
import { RELATIVE_TICK_MS } from '../../lib/relative-now';

// What presence statuses render from: each peer's last-seen instant and the clock they are read at.
export type PresenceClock = { now: number; lastSeen: ReadonlyMap<string, number> };

/** A peer seen again after this long is back from away: the clock republishes at once. Every product's 5 minutes. */
export const PRESENCE_AWAY_AFTER_MS = 5 * 60 * 1000;

// Realtime presence state for an item's room (liveworkspace/docs/specs/011-workbench/peer-activity.md "Presence"):
// who's connected, each peer's last-seen timestamp, and their tab focus, selection, cursor, laser trail and view.
// The room connection writes these through the returned setters; the editor reads them (through its presence rows)
// to build the cursor, laser and selection rows it renders. One copy for every editor, typed by what each product's
// participant, agent and selection look like; a product binds it in its own `[id]/usePresenceState.ts`.
// `usePresenceCore` is everything but where peers point; `usePresenceState` adds cursors held as state and laser
// trails in a store. An editor that keeps cursors and avatars in its own per-frame store (liveplanner, livehuddle:
// lib/peer-motion.ts) builds on the core instead.
export function usePresenceCore<P extends { id: string }, A = unknown, S = unknown>(
  awayAfterMs: number = PRESENCE_AWAY_AFTER_MS,
) {
  // Live presence: the participants connected to this item's
  // Durable Object room right now. Includes ourselves once our `hello`
  // round-trips. Rendered in the editor header avatar stack.
  const [livePresence, setLivePresence] = useState<P[]>([]);
  // Agents present in the room (docs/specs/024-agents/agent-presence.md), apart from the sessions: they are
  // folded into the tab rows, never counted as people.
  const [liveAgents, setLiveAgents] = useState<A[]>([]);
  // Read by the idle tick (below), which runs for agents as it does for people.
  const agentsPresentRef = useRef(false);
  useEffect(() => {
    agentsPresentRef.current = liveAgents.length > 0;
  }, [liveAgents]);
  // Wall-clock timestamp of each peer's last observed interaction: seeded on presence arrival, bumped on
  // every incoming op (cursor / selection / tab). The bump lands in a ref, because re-rendering the tree
  // on every cursor packet just to move an idle timestamp would be wasteful. Render never reads the ref:
  // it reads `presenceClock`, a snapshot the idle tick republishes every 30s (so a peer who falls idle
  // turns away without anything else re-rendering), and that a bump republishes at once when a peer
  // arrives or returns from idle (so they turn online immediately).
  // (docs/specs/003-system-architecture/react-state-and-effects.md)
  const lastSeenRef = useRef<Map<string, number>>(new Map());
  const [presenceClock, setPresenceClock] = useState<PresenceClock>(() => ({
    now: Date.now(),
    lastSeen: new Map(),
  }));
  const publish = useCallback(
    () => setPresenceClock({ now: Date.now(), lastSeen: new Map(lastSeenRef.current) }),
    [],
  );
  // The tick re-renders the whole editor, so it runs only when it can change what shows: never
  // while the page is hidden (it catches up as the page comes back), and never on an item
  // nobody else has been seen on, which is most of them.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'hidden') return;
      if (lastSeenRef.current.size === 0 && !agentsPresentRef.current) return;
      publish();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    const id = window.setInterval(tick, RELATIVE_TICK_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [publish]);
  const markSeen = useCallback(
    (participantId: string) => {
      const at = Date.now();
      const prev = lastSeenRef.current.get(participantId);
      lastSeenRef.current.set(participantId, at);
      if (prev === undefined || at - prev >= awayAfterMs) publish();
    },
    [publish, awayAfterMs],
  );
  // Which tab each remote participant is currently looking at. Driven
  // by the room's 'tab-focus' op; updated on every active-tab change
  // and on initial room connect. Used to render avatar dots on the
  // matching TabBar entries so collaborators can see at a glance
  // where everyone is working.
  const [remoteTabFocus, setRemoteTabFocus] = useState<Map<string, string>>(new Map());
  // Per-participant selection: which element each remote participant
  // currently has focused (null means deselected). Cleared for any
  // participant who drops out of presence. Drives the on-element badges
  // in BoxedElementView so users can see in real time what others are
  // working on.
  const [remoteSelections, setRemoteSelections] = useState<Map<string, S>>(new Map());
  // Follow-me (docs/specs/012-collaboration/follow-me-viewport.md): where each peer is looking. Unsolicited, so it is
  // collected for everyone and read only while somebody is being followed: held in a store, not state here, since each
  // peer who pans sends ten a second and state would render the whole editor for every one; only the follow reads it,
  // and it renders for the peer it follows (docs/specs/008-canvas/canvas-performance.md).
  const [remoteViewports] = useState(() =>
    createStateStore<Map<string, RemoteViewport>>(new Map()),
  );
  // Who follows us (docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom"), by presence id, as the
  // room tells this socket alone.
  const [followerIds, setFollowerIds] = useState<readonly string[]>([]);

  return {
    livePresence,
    setLivePresence,
    liveAgents,
    setLiveAgents,
    lastSeenRef,
    presenceClock,
    markSeen,
    remoteTabFocus,
    setRemoteTabFocus,
    remoteSelections,
    setRemoteSelections,
    remoteViewports,
    setRemoteViewports: remoteViewports.set,
    followerIds,
    setFollowerIds,
  };
}

/** The core, plus each peer's cursor (state) and laser trail (a store): livediagram's, livedocuments', livedesign's
 * and liveknowledge's presence. */
export function usePresenceState<P extends { id: string }, A = unknown, S = unknown>(
  awayAfterMs: number = PRESENCE_AWAY_AFTER_MS,
) {
  const core = usePresenceCore<P, A, S>(awayAfterMs);
  // Live cursor positions for every remote participant. Stored in
  // canvas-coords (pre-transform) so they pan / zoom correctly with
  // the canvas. `null` cursor means the participant moved off the
  // canvas surface; we keep the entry around (vs deleting) so the
  // last-seen position can still inform analytics later if needed.
  const [remoteCursors, setRemoteCursors] = useState<
    Map<string, { tabId: string; x: number; y: number } | null>
  >(new Map());
  // Per-participant laser-pointer trails, keyed by participant id.
  // Each entry is a buffer of recent points; the LaserOverlay filters
  // them by age and renders the fading line. Trail buffers are
  // bounded both by time (LIFETIME_MS in the overlay) and by a hard
  // cap of 60 points in the receive handler so a flood can't grow the
  // buffer without bound. Scoped per tab in the op itself.
  // Held in a store, not state here: a trail moves a frame at a time while a peer points, and state rendered the
  // whole editor for each frame. Only the laser overlay reads it (docs/specs/008-canvas/canvas-performance.md).
  const [remoteLaserTrails] = useState(() =>
    createStateStore<Map<string, { tabId: string; points: LaserPoint[] }>>(new Map()),
  );
  return {
    ...core,
    remoteCursors,
    setRemoteCursors,
    remoteLaserTrails,
    setRemoteLaserTrails: remoteLaserTrails.set,
  };
}
