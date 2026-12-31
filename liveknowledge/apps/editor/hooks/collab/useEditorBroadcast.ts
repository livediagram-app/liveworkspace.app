// Outbound realtime traffic: the throttled cursor and viewport broadcasters.
// Lifted out of editor-page.tsx so the page file stays focused on
// orchestration; the inbound side (the connectRoom + handlers
// effect) stays in editor-page for now because its handlers touch
// many setters scattered across the page (next slice on deck).
//
// Throttle: both broadcasters cap at ~30 Hz (33 ms between sends).
// That matches the cursor packet rates the document-room
// Durable Object expects per docs/specs/015-api/api.md; faster sends would just be
// dropped on the wire.

import { useEffect, useEffectEvent, useRef } from 'react';
import type { RoomOutgoing } from '@liveknowledge/api-schema';
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';

export const BROADCAST_THROTTLE_MS = 33;
// The viewport (docs/specs/012-collaboration/follow-me-viewport.md) publishes at ~10 Hz, a third of the cursor's rate: a
// camera is not a pointer, 10 Hz is smooth for a pan, and an idle participant
// sends nothing at all because this only fires on change.
const VIEWPORT_THROTTLE_MS = 100;

// Minimal shape of the room-handle the realtime effect stashes in a
// ref. We only need `send` here; the rest of the connectRoom API
// (close, listeners) is read elsewhere in editor-page.
type RoomHandle = { send: (msg: RoomOutgoing) => void };

type EditorBroadcastDeps = {
  // Ref carrying the live WS room handle (null before connect, null
  // after close). The hook reads through .current on every
  // broadcast so a reconnect doesn't require re-rendering the page.
  roomRef: React.RefObject<RoomHandle | null>;
  // Gate state. Broadcasts are no-ops until all three are true; the
  // realtime effect won't have opened the socket otherwise and we'd
  // be sending into the void.
  hydrated: boolean;
  documentId: string | null;
  documentShareable: boolean;
  // The document's team (docs/specs/013-workspace/team-shared-documents.md), null for a personal document. A team
  // document is a live room for its members even without a share link,
  // so cursor ops broadcast for it too.
  documentTeamId: string | null;
  // Which tab is currently active. Stamped on every cursor op so peers can filter cursors by tab.
  activeId: string;
};

type EditorBroadcastApi = {
  // Send the local cursor position (canvas-coords) to the room.
  // Pass `null` when the pointer leaves the canvas so peers can
  // hide the indicator.
  broadcastCursor: (pos: { x: number; y: number } | null) => void;
  // Publish where we are looking (docs/specs/012-collaboration/follow-me-viewport.md), for anyone following us.
  broadcastViewport: (
    pan: { x: number; y: number },
    zoom: number,
    size: { width: number; height: number },
  ) => void;
};

export function useEditorBroadcast(deps: EditorBroadcastDeps): EditorBroadcastApi {
  // Published while anyone else can be here: a link, or a space with others in it.
  const sharedSpace = useSharedSpace(deps.documentTeamId);
  const lastCursorSentRef = useRef(0);
  // The cursor position a throttle window held back, sent when the window ends: the last move of a quick drag or
  // flick lands inside one, and dropping it left peers seeing the cursor parked short of where it stopped.
  // Held as its own send, so it names the tab it was made on, never the one shown when the window opened.
  const pendingCursorRef = useRef<(() => void) | null>(null);
  const cursorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (cursorTimerRef.current) clearTimeout(cursorTimerRef.current);
    },
    [],
  );
  const lastViewportSentRef = useRef(0);
  const pendingViewportRef = useRef<(() => void) | null>(null);
  const viewportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (viewportTimerRef.current) clearTimeout(viewportTimerRef.current);
    },
    [],
  );

  const broadcastCursor = (pos: { x: number; y: number } | null) => {
    if (!deps.hydrated || !deps.documentId || (!deps.documentShareable && !sharedSpace)) return;
    const send = (at: { x: number; y: number } | null) => {
      lastCursorSentRef.current = performance.now();
      deps.roomRef.current?.send({
        kind: 'op',
        op: { kind: 'cursor', tabId: deps.activeId, x: at?.x ?? null, y: at?.y ?? null },
      });
    };
    const wait = BROADCAST_THROTTLE_MS - (performance.now() - lastCursorSentRef.current);
    if (pos && wait > 0) {
      pendingCursorRef.current = () => send(pos);
      cursorTimerRef.current ??= setTimeout(() => {
        cursorTimerRef.current = null;
        const pending = pendingCursorRef.current;
        pendingCursorRef.current = null;
        pending?.();
      }, wait);
      return;
    }
    // Sent now (or the pointer left): nothing held back is still true.
    pendingCursorRef.current = null;
    if (cursorTimerRef.current) {
      clearTimeout(cursorTimerRef.current);
      cursorTimerRef.current = null;
    }
    send(pos);
  };

  // Put away (another browser tab, the window minimised), the page retracts our cursor once: no pointer event says
  // the pointer left, so peers kept it parked where it last was for as long as we were gone. Our next move on the
  // canvas brings it back.
  const retractCursor = useEffectEvent(() => broadcastCursor(null));
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') retractCursor();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Viewport (docs/specs/012-collaboration/follow-me-viewport.md): where we are looking. Same presence gate as the
  // cursor — no room, no publish — on its own slower throttle.
  const broadcastViewport = (
    pan: { x: number; y: number },
    zoom: number,
    size: { width: number; height: number },
  ) => {
    if (!deps.hydrated || !deps.documentId || (!deps.documentShareable && !sharedSpace)) return;
    const send = () => {
      lastViewportSentRef.current = performance.now();
      deps.roomRef.current?.send({
        kind: 'op',
        op: { kind: 'viewport', tabId: deps.activeId, pan, zoom, size },
      });
    };
    const wait = VIEWPORT_THROTTLE_MS - (performance.now() - lastViewportSentRef.current);
    if (wait > 0) {
      // Held back and sent as the window ends, so the last view of a pan, a pinch or an eased zoom always goes out
      // and a follower never stops short of where we stopped (liveworkspace/docs/specs/011-workbench/smooth-zoom.md).
      pendingViewportRef.current = send;
      viewportTimerRef.current ??= setTimeout(() => {
        viewportTimerRef.current = null;
        const pending = pendingViewportRef.current;
        pendingViewportRef.current = null;
        pending?.();
      }, wait);
      return;
    }
    pendingViewportRef.current = null;
    send();
  };

  return {
    broadcastCursor,
    broadcastViewport,
  };
}
