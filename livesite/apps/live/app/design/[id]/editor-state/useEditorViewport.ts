import { useKeyboardAvoidance } from '@liveworkspace/workbench/hooks/canvas/useKeyboardAvoidance';
import { useSheetAvoidance } from '@liveworkspace/workbench/hooks/canvas/useSheetAvoidance';
import { useCallback, useEffect, useRef, useEffectEvent } from 'react';
import { useFollowMe } from '@liveworkspace/workbench/hooks/collab/useFollowMe';
import { useShowFollowersMyView } from '@liveworkspace/workbench/hooks/collab/useShowFollowersMyView';
import { useEditorViewport as useViewportState } from '@/hooks/canvas/useEditorViewport';
import { siteFitRef } from '@/components/site/site-view';
import { useCanvasPinchZoom } from '@/hooks/canvas/useCanvasPinchZoom';
import { useCapabilities } from '@/hooks/persistence/useCapabilities';
import { useTabEntryEffects } from '../useTabEntryEffects';
import { useCollabDeepLinkCapture } from '../useCollabDeepLink';
import { useAssignRef } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { boundsOfElements } from '@liveworkspace/workbench/lib/changeset-reveals';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';
import type { EditorPersistence } from './useEditorPersistence';
import type { EditorCollaboration } from './useEditorCollaboration';

// The view: the viewport (pan, zoom, fit) and keyboard avoidance, publishing and following viewports, the changeset
// reveal, pinch zoom, the Inbox deep-link capture and the tab-entry fit.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorViewport({
  selectionSlice,
  sessionSlice,
  persistenceSlice,
  collaborationSlice,
}: {
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
  persistenceSlice: EditorPersistence;
  collaborationSlice: EditorCollaboration;
}) {
  const { activeId, setActiveId, readSelection } = selectionSlice;
  const {
    roomRef,
    sharePasswordGate,
    toast,
    livePresence,
    remoteViewports,
    followerIds,
    followingRef,
    loadedTabIds,
    warmTabId,
    hydrated,
  } = sessionSlice;
  const { tabsRef } = persistenceSlice;
  const { revealChangesetRef, activeTab, broadcastViewport } = collaborationSlice;
  const {
    viewport,
    setViewportOffset,
    setViewportZoom,
    zoomRef,
    viewportOffsetRef,
    canvasMainRef,
    getViewportCenter,
    getViewportCanvasRect,
    fitToScreen,
    fitToBounds,
    scrollIntoView,
  } = useViewportState({ activeTab, readSelection });
  // A phone's keyboard never hides the caret on the canvas (useKeyboardAvoidance).
  useKeyboardAvoidance({ canvasMainRef, zoomRef, setViewportOffset });
  // A phone's menu sheet never hides the element it is about (useSheetAvoidance).
  useSheetAvoidance({ canvasMainRef, viewport });

  // Publish where WE are looking, on change (docs/specs/012-collaboration/follow-me-viewport.md). Unsolicited by design
  // (see the RoomOp comment) and throttled to ~10 Hz inside the broadcaster,
  // so an idle participant sends nothing at all.
  // `broadcastViewport` is re-created every render, so it is called through an effect event. It follows
  // the viewport store (a pan or zoom renders no part of the editor) and sends again on a tab switch.
  const publishViewNow = () => {
    const view = viewport.get();
    const node = canvasMainRef.current;
    broadcastViewport(view.offset, view.zoom, {
      width: node?.offsetWidth ?? 0,
      height: node?.offsetHeight ?? 0,
    });
  };
  const publishViewport = useEffectEvent(publishViewNow);
  useEffect(() => {
    publishViewport();
    return viewport.subscribe(publishViewport);
  }, [viewport, activeId]);
  // A new follower is shown our view at once, not at our next pan.
  useShowFollowersMyView(followerIds, publishViewNow);

  // Follow-me viewport (docs/specs/012-collaboration/follow-me-viewport.md): pin our pan / zoom / tab to a peer's until
  // we take the canvas back. View-role visitors can both follow and be
  // followed: it mutates nothing, and the audience on a view link is exactly
  // who most needs it.
  // A tab we are about to land on already aimed, so the tab-entry fit-to-screen leaves it alone (it runs a frame
  // later and would otherwise snap the view straight back off where it was aimed).
  const skipTabFitRef = useRef<string | null>(null);
  // Following someone onto another tab lands on their view: the entry fit would move it, which the follow reads as a
  // gesture of our own and ends (docs/specs/012-collaboration/follow-me-viewport.md). Stable, as useFollowMe applies
  // a view again whenever it changes.
  const followTab = useCallback(
    (tabId: string) => {
      skipTabFitRef.current = tabId;
      setActiveId(tabId);
    },
    [setActiveId],
  );
  const followMe = useFollowMe({
    remoteViewports,
    livePresenceIds: livePresence.map((p) => p.id),
    activeId,
    viewport,
    onFollowTab: followTab,
    onNotice: (message) => toast.info(message),
    followerIds,
    nameOf: (id) => livePresence.find((p) => p.id === id)?.name ?? 'Someone',
    sendFollow: (target) => roomRef.current?.send({ kind: 'op', op: { kind: 'follow', target } }),
  });
  useAssignRef(followingRef, followMe.followingId);

  // A tab we are about to land on already aimed, so the tab-entry
  // fit-to-screen below leaves it alone (it runs a frame later and would
  // otherwise snap the view straight back off the element).

  // The toast's Show (docs/specs/024-agents/agent-changesets.md "In the editor", CS34): the tab, then
  // every element the changeset touched that is still there, framed no closer than 100%.
  useAssignRef(revealChangesetRef, (tabId: string, ids: readonly string[]) => {
    const tab = tabsRef.current.find((t) => t.id === tabId);
    const bounds = tab ? boundsOfElements(tab.elements, ids) : null;
    if (!bounds) return;
    if (tabId !== activeId) {
      skipTabFitRef.current = tabId;
      setActiveId(tabId);
    }
    fitToBounds(bounds, { maxZoom: 1 });
  });
  // Server capabilities (GET /api/capabilities). Fetched once at mount.
  const { emailEnabled } = useCapabilities(sharePasswordGate === null);

  // Pinch-to-zoom on touch screens + trackpad pinch (Ctrl+wheel).
  const { isPinchingRef } = useCanvasPinchZoom({
    canvasMainRef,
    viewport,
  });

  // Capture an Inbox element deep link BEFORE the tab-entry
  // effect below rewrites the hash to the plain #t= pin (docs/specs/013-workspace/inbox.md §1).
  // Consumed further down by useCollabDeepLink once the tab is ready.
  const collabDeepLink = useCollabDeepLinkCapture();

  // Tab-entry side effects (URL #t= pin + fit-to-screen once per tab
  // entry). See useTabEntryEffects. A tab showing pages frames the page you were
  // last on (else its first) instead (set by usePagesMode below), never the whole row.
  const frameFirstPageRef = useRef<(() => void) | null>(null);
  const { requestFit } = useTabEntryEffects({
    hydrated,
    activeId,
    elementCount: activeTab.elements.length,
    elements: activeTab.elements,
    tabLoaded: loadedTabIds.has(activeId),
    warmTabId,
    fitToScreen: () => {
      // A site tab frames its current page's row of breakpoint frames (site-editor.md "The canvas").
      if (activeTab.site && siteFitRef.current) siteFitRef.current();
      else (frameFirstPageRef.current ?? fitToScreen)();
    },
    skipFitForTabRef: skipTabFitRef,
  });

  // Every Fit the editor offers (the zoom menu, Shift+1, the command palette, the split seam) frames a site tab's
  // current page row with the site's own Fit (site-editor.md "The canvas"): a site tab has no elements to fit.
  const site = !!activeTab.site;
  const fitView = useCallback(() => {
    if (site && siteFitRef.current) siteFitRef.current();
    else fitToScreen();
  }, [site, fitToScreen]);

  return {
    viewport,
    setViewportOffset,
    setViewportZoom,
    zoomRef,
    viewportOffsetRef,
    canvasMainRef,
    getViewportCenter,
    getViewportCanvasRect,
    fitToScreen: fitView,
    scrollIntoView,
    followMe,
    skipTabFitRef,
    emailEnabled,
    isPinchingRef,
    collabDeepLink,
    frameFirstPageRef,
    requestFit,
  };
}

export type EditorViewport = ReturnType<typeof useEditorViewport>;
