'use client';

// Follow on a plan (docs/specs/012-collaboration/follow-me-viewport.md): where we are looking goes to the room, and
// the shared useFollowMe pins our view to the person we follow, through the plan's view store (lib/plan-view.ts), so
// on a Board, Sheet, Dashboard or Form tab it is that page's scroll that follows and that breaks the follow when we
// scroll it ourselves. Anyone may follow and be followed, a Viewer and a Participant included: it changes nothing.
import { useCallback, useEffect, useState, type RefObject } from 'react';
import type { RoomOutgoing } from '@liveplanner/api-schema';
import type { ViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import type { ReadableStore } from '@liveworkspace/workbench/lib/state-store';
import {
  useFollowMe,
  type RemoteViewport,
} from '@liveworkspace/workbench/hooks/collab/useFollowMe';
import { useShowFollowersMyView } from '@liveworkspace/workbench/hooks/collab/useShowFollowersMyView';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { createPlanViewStore, planScrollerIn, type PlanViewStore } from '@/lib/plan-view';
import { getSheetZoom, setSheetZoom, subscribeSheetZoom } from '@/hooks/sheets/sheet-zoom';

/** A view goes out at most this often while it moves (about 10 Hz), its last position always. */
export const VIEWPORT_THROTTLE_MS = 100;

type Tab = { id: string; kind?: string };

export function usePlanFollow({
  canvas,
  canvasMainRef,
  tabs,
  activeId,
  setActiveId,
  skipTabFitRef,
  live,
  roomRef,
  remoteViewports,
  followerIds,
  livePresence,
  notify,
}: {
  canvas: ViewportStore;
  canvasMainRef: RefObject<HTMLElement | null>;
  tabs: readonly Tab[];
  activeId: string;
  setActiveId: (tabId: string) => void;
  // A tab entered to follow someone keeps the view it is given, not the entry's fit.
  skipTabFitRef: { current: string | null };
  // The room is open for this plan: nothing is sent before.
  live: boolean;
  roomRef: RefObject<{ send: (msg: RoomOutgoing) => void } | null>;
  remoteViewports: ReadableStore<Map<string, RemoteViewport>>;
  followerIds: readonly string[];
  livePresence: readonly { id: string; name: string }[];
  notify: (message: string) => void;
}) {
  // Read when the view or a publish asks, never during render.
  const live$ = useLatest({ tabs, activeId, live, canvasMainRef, roomRef });
  const [view] = useState(() => planViewOf(canvas, live$));
  const [publisher] = useState(() => viewPublisher(view, live$));
  // Publish where we are looking, on change and on a tab switch.
  useEffect(() => {
    publisher.publish(false);
    const stop = view.subscribe(() => publisher.publish(false));
    return () => {
      stop();
      publisher.cancel();
    };
  }, [view, publisher, activeId, live]);
  // A new follower lands on our view at once, not at our next scroll.
  useShowFollowersMyView(followerIds, () => publisher.publish(true));

  // Stable, as useFollowMe applies a view again whenever it changes.
  const onFollowTab = useCallback(
    (tabId: string) => {
      // A tab this session cannot open (a tab-scoped link) is not followed onto.
      if (!live$.current.tabs.some((t) => t.id === tabId)) return;
      view.aim(tabId);
      skipTabFitRef.current = tabId;
      setActiveId(tabId);
    },
    [view, live$, skipTabFitRef, setActiveId],
  );

  const followMe = useFollowMe({
    remoteViewports,
    livePresenceIds: livePresence.map((p) => p.id),
    activeId,
    viewport: view,
    onFollowTab,
    onNotice: notify,
    followerIds,
    nameOf: (id) => livePresence.find((p) => p.id === id)?.name ?? 'Someone',
    sendFollow: (target) => roomRef.current?.send({ kind: 'op', op: { kind: 'follow', target } }),
    readCanvasSize: () => view.size(),
  });
  return { followMe, planView: view };
}

type Live = {
  tabs: readonly Tab[];
  activeId: string;
  live: boolean;
  canvasMainRef: RefObject<HTMLElement | null>;
  roomRef: RefObject<{ send: (msg: RoomOutgoing) => void } | null>;
};

// The plan's view (lib/plan-view.ts) over the editor's canvas and the tab on screen.
function planViewOf(canvas: ViewportStore, live$: { readonly current: Live }): PlanViewStore {
  return createPlanViewStore({
    canvas,
    activeTabId: () => live$.current.activeId,
    kindOf: (id) => live$.current.tabs.find((t) => t.id === id)?.kind,
    scroller: () => planScrollerIn(live$.current.canvasMainRef.current),
    canvasSize: () => {
      const node = live$.current.canvasMainRef.current;
      return node ? { width: node.offsetWidth, height: node.offsetHeight } : null;
    },
    sheetZoom: { get: getSheetZoom, set: setSheetZoom, subscribe: subscribeSheetZoom },
  });
}

// Sends our view as a `viewport` op: on change only, at most VIEWPORT_THROTTLE_MS apart, and a position held back
// is sent as its window ends, so a follower never stops short of where we stopped. `force` sends it now, changed or
// not (a new follower). Nothing before the room is open.
function viewPublisher(view: PlanViewStore, live$: { readonly current: Live }) {
  let lastKey = '';
  let lastAt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const publish = (force: boolean) => {
    const { live, activeId, roomRef } = live$.current;
    if (!live) return;
    const now = view.get();
    const size = view.size();
    const key = `${activeId}|${now.offset.x}|${now.offset.y}|${now.zoom}|${size?.width}|${size?.height}`;
    if (!force && key === lastKey) return;
    const wait = VIEWPORT_THROTTLE_MS - (performance.now() - lastAt);
    if (!force && wait > 0) {
      timer ??= setTimeout(() => {
        timer = null;
        publish(false);
      }, wait);
      return;
    }
    lastKey = key;
    lastAt = performance.now();
    roomRef.current?.send({
      kind: 'op',
      op: {
        kind: 'viewport',
        tabId: activeId,
        pan: now.offset,
        zoom: now.zoom,
        ...(size ? { size } : {}),
      },
    });
  };
  return {
    publish,
    cancel: () => {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
