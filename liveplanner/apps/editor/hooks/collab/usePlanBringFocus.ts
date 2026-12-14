'use client';

// Bring Focus on a plan (docs/specs/012-collaboration/bring-focus.md): an Editor's press asks everyone else to come
// and look, and somebody else's press leaves an invitation here. The invitation's rules (one at a time, its expiry,
// a one-off landing) are the workbench's useFocusInvite; whether a view is already there, and what the presser is
// told, its lib/focus-audience. This hook adds a plan's places: a card on a board is centred where it stands on this
// screen (columns collapsed, a narrower window), and a page that is still being drawn is waited for.
import { useCallback, useRef, type RefObject } from 'react';
import type { RoomOutgoing } from '@liveplanner/api-schema';
import type { ReadableStore } from '@liveworkspace/workbench/lib/state-store';
import type { RemoteViewport } from '@liveworkspace/workbench/hooks/collab/useFollowMe';
import { useFocusInvite } from '@liveworkspace/workbench/hooks/collab/useFocusInvite';
import { focusPressOutcome, viewIsCentredOn } from '@liveworkspace/workbench/lib/focus-audience';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { coversCanvas, planScrollerIn, type PlanViewStore } from '@/lib/plan-view';
import {
  cardTarget,
  centreInPage,
  focusPressMessage,
  panCentring,
  targetElementIn,
} from '@/lib/plan-focus';
import { track } from '@/lib/telemetry';

/** How many frames a landing waits for its tab and its card to be drawn, about two seconds. */
const LANDING_WAIT_FRAMES = 120;

type Point = { x: number; y: number };

export function usePlanBringFocus(deps: {
  planView: PlanViewStore;
  canvasMainRef: RefObject<HTMLElement | null>;
  tabs: readonly { id: string; kind?: string }[];
  activeId: string;
  setActiveId: (tabId: string) => void;
  skipTabFitRef: { current: string | null };
  // Centre a canvas point (a tab nothing covers), keeping the zoom.
  centreCanvasOn: (at: Point) => void;
  // An Editor in an open room: who may press (bring-focus.md "Rules").
  canPress: boolean;
  roomRef: RefObject<{ send: (msg: RoomOutgoing) => void } | null>;
  remoteViewports: ReadableStore<Map<string, RemoteViewport>>;
  livePresence: readonly { id: string }[];
  notify: (message: string) => void;
}) {
  const ref = useLatest(deps);
  // The card the live invitation names, beside the point useFocusInvite keeps.
  const targetRef = useRef<string | undefined>(undefined);
  const landingRef = useRef(0);

  // The point to centre on this screen: the named card where it stands here, else the presser's point.
  const pointOf = useCallback(
    (at: Point, target: string | undefined): Point => {
      const scroller = planScrollerIn(ref.current.canvasMainRef.current);
      const el = scroller && target ? targetElementIn(scroller, target) : null;
      return scroller && el ? centreInPage(scroller, el.getBoundingClientRect()) : at;
    },
    [ref],
  );

  const isThere = useCallback(
    (tabId: string, at: Point, target: string | undefined) => {
      const d = ref.current;
      if (tabId !== d.activeId) return false;
      const size = d.planView.size();
      if (!size) return false;
      const view = d.planView.get();
      return viewIsCentredOn({ size, pan: view.offset, zoom: view.zoom }, pointOf(at, target));
    },
    [ref, pointOf],
  );

  // Taking it: to the tab, then, once it and the card are drawn, the point in the middle at this screen's zoom.
  const land = useCallback(
    (tabId: string, at: Point, target: string | undefined) => {
      const d = ref.current;
      const run = ++landingRef.current;
      let frames = 0;
      const step = () => {
        if (run !== landingRef.current) return;
        const now = ref.current;
        const covered = coversCanvas(now.tabs.find((t) => t.id === tabId)?.kind);
        const scroller = planScrollerIn(now.canvasMainRef.current);
        const onTab = now.activeId === tabId;
        const drawn = !covered || (!!scroller && (!target || !!targetElementIn(scroller, target)));
        if (!onTab || !drawn) {
          // A page or card that never comes is centred on the presser's point once the wait is over.
          if (++frames <= LANDING_WAIT_FRAMES) {
            requestAnimationFrame(step);
            return;
          }
          if (!onTab || (covered && !scroller)) return;
        }
        if (!covered) {
          now.centreCanvasOn(at);
          return;
        }
        const size = now.planView.size();
        if (!size) return;
        now.planView.setView({
          zoom: now.planView.get().zoom,
          offset: panCentring(pointOf(at, target), size),
        });
      };
      if (tabId !== d.activeId) {
        if (!d.tabs.some((t) => t.id === tabId)) return;
        d.skipTabFitRef.current = tabId;
        d.setActiveId(tabId);
      }
      step();
    },
    [ref, pointOf],
  );

  // The tab the live invitation is on.
  const inviteTabRef = useRef<string | null>(null);
  const invite = useFocusInvite({
    // Taking it does the whole landing in onCentreOn: the tab switch waits there for the page.
    onFollowTab: () => {},
    onCentreOn: (at) => land(inviteTabRef.current ?? ref.current.activeId, at, targetRef.current),
    // Judged before the invitation is kept (receiveFocusHere below), with its card.
    isAlreadyThere: () => false,
  });

  // A peer's press: offered unless this screen is already looking at it.
  const receiveFocusHere = useCallback(
    (from: string, tabId: string, at: Point, target: string | undefined) => {
      if (isThere(tabId, at, target)) return;
      targetRef.current = target;
      inviteTabRef.current = tabId;
      invite.receiveFocusHere(from, tabId, at);
    },
    [isThere, invite],
  );

  // Our press, on a card of the board on screen: everyone else is asked; our own view stays.
  const bringFocusToCard = useCallback(
    (itemId: string) => {
      const d = ref.current;
      if (!d.canPress) return;
      const scroller = planScrollerIn(d.canvasMainRef.current);
      const target = cardTarget(itemId);
      const el = scroller ? targetElementIn(scroller, target) : null;
      if (!scroller || !el) return;
      const at = centreInPage(scroller, el.getBoundingClientRect());
      const room = d.roomRef.current;
      room?.send({
        kind: 'op',
        op: { kind: 'focus-here', tabId: d.activeId, at, zoom: d.planView.get().zoom, target },
      });
      // A press that moves nobody is invisible from this side, so say which kind of nobody it was.
      const views = d.remoteViewports.get();
      const peerIds = d.livePresence.map((p) => p.id);
      const outcome = focusPressOutcome({
        sent: !!room,
        peerIds,
        viewports: views,
        tabId: d.activeId,
        at,
      });
      const asked = peerIds.filter((id) => {
        const v = views.get(id);
        return !(
          v &&
          v.tabId === d.activeId &&
          v.size &&
          viewIsCentredOn({ size: v.size, pan: v.pan, zoom: v.zoom }, at)
        );
      }).length;
      d.notify(focusPressMessage(outcome, asked));
      track('Canvas', 'Used', 'BringFocus');
    },
    [ref],
  );

  return {
    focusInvite: invite,
    receiveFocusHere,
    bringFocusToCard: deps.canPress ? bringFocusToCard : undefined,
  };
}
