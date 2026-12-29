'use client';

// A page whose content is still on its way (docs/specs/030-knowledgebase/page-surface.md "Switching pages"). The
// workbench's TabLoadOverlay covered the whole surface, the page tree, the top row and the rail with it, in an opaque
// sheet that flashed for a few frames on a page's first visit (Work Tracker 1465). Here the page area alone is held:
// the veil sits over the page's scroll container and under the chrome (which stays live), takes every press at once
// so nothing lands on the placeholder (the edits themselves are shut by `editsBlocked`), and shows the page column's
// skeleton (the workbench's TabLoadSkeleton, its title and lines blocked out, Work Tracker 2026) only once the wait
// has lasted PAGE_LOAD_VEIL_DELAY_MS, so a quick load shows nothing at all. "Loading page…" is for a screen reader,
// from the first frame. A failed load keeps the workbench's error card with its Retry.
import {
  TabLoadSkeleton,
  useShownAfter,
} from '@liveworkspace/workbench/components/canvas/TabLoadSkeleton';

/** How long a page may take before its skeleton shows (ms). */
export const PAGE_LOAD_VEIL_DELAY_MS = 300;

export function PageLoadVeil() {
  const shown = useShownAfter(PAGE_LOAD_VEIL_DELAY_MS);
  return (
    <div data-page-load-veil="" aria-busy="true" className="absolute inset-0 z-[1]">
      <p role="status" className="sr-only">
        Loading page…
      </p>
      {shown ? <TabLoadSkeleton shape="article" /> : null}
    </div>
  );
}
