import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { resetSpace3DTurn } from '@/lib/space-3d/space-3d-turn';

/**
 * Another tab opens on the default view (the owner, 2026-11-27: "when I change tab or enter a new space reset my zoom
 * to default perspective"; 3d-view.md "Turning the camera"): the camera unturned, and in Edit the tab framed a frame
 * later (walking, the walk's camera centres the character at 180%).
 *
 * A tab entered already aimed names itself in `skipFitForTabRef` (following someone onto their tab, a nudge's jump,
 * a changeset's Show, side by side), as the tab-entry fit reads it (useTabEntryEffects): it is not framed, or the fit
 * would undo the aim, and a follow would end, since any change to the view is read as your own gesture
 * (follow-me-viewport.md). Read here, never cleared: the tab-entry fit consumes it.
 */
export function useTabChangeView({
  activeId,
  walking,
  fitTab,
  skipFitForTabRef,
}: {
  activeId: string;
  walking: boolean;
  fitTab: () => void;
  skipFitForTabRef: RefObject<string | null>;
}): void {
  const firstTab = useRef(true);
  const walkingNow = useLatest(walking);
  const fitRef = useLatest(fitTab);
  useEffect(() => {
    resetSpace3DTurn();
    if (firstTab.current) {
      firstTab.current = false;
      return;
    }
    if (walkingNow.current) return;
    if (skipFitForTabRef.current === activeId) return;
    const frame = requestAnimationFrame(() => fitRef.current());
    return () => cancelAnimationFrame(frame);
  }, [activeId, walkingNow, fitRef, skipFitForTabRef]);
}

/**
 * Switch to a tab the caller aims itself (a follow, a nudge's jump): the tab is named in `skipFitForTabRef` first, so
 * neither the tab-change framing above nor the tab-entry fit moves the view the caller sets.
 */
export function useAimedTabSwitch(
  skipFitForTabRef: RefObject<string | null>,
  setActiveId: (tabId: string) => void,
): (tabId: string) => void {
  return useCallback(
    (tabId: string) => {
      skipFitForTabRef.current = tabId;
      setActiveId(tabId);
    },
    [skipFitForTabRef, setActiveId],
  );
}
