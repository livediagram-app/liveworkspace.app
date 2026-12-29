'use client';

import { useEffect } from 'react';

// While the active tab's content is on its way, fetch the code of what an empty tab shows once it lands (its start,
// its empty-canvas card), so the skeleton hands straight over to it in one frame rather than to a blank canvas while
// that code arrives (each product's docs/specs/006-*/per-tab-storage.md "No blank gap before the start"). Each
// preload is a lazy panel's (`@liveworkspace/ui/lazy-panel`): fetched once, never rejecting, and drawn in the commit
// that first shows it once its code is in. Pass a list that lives at module level, so it is the same every render.
export function usePreloadWhileLoading(
  loading: boolean,
  panels: ReadonlyArray<{ preload: () => Promise<void> }>,
): void {
  useEffect(() => {
    if (!loading) return;
    for (const panel of panels) void panel.preload();
  }, [loading, panels]);
}
