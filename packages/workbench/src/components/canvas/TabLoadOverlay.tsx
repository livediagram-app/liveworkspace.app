'use client';

import { ApiErrorPage } from '../chrome/ApiErrorPage';
import {
  TAB_LOAD_SKELETON_DELAY_MS,
  TabLoadSkeleton,
  useShownAfter,
  type TabSkeletonShape,
} from './TabLoadSkeleton';

// Blocking overlay shown over the canvas while the ACTIVE tab's content
// is still being fetched (docs/specs/006-document/per-tab-storage.md lazy per-tab load), or after that
// fetch failed. It must BLOCK interaction rather than just decorate, for
// two reasons:
//   1. Until the GET lands, local state holds an empty-elements
//      placeholder. Without this overlay the user sees the "Empty
//      canvas" prompt and assumes their document was lost.
//   2. If they then add an element to that placeholder, the autosave
//      persists the empty-plus-new tab and WIPES the real server row.
//      A pointer-capturing overlay makes that impossible (the start and
//      the empty-canvas card wait for `ready` too, per-tab-storage.md).
// It renders as the last child of the canvas <main> (which is
// `relative`), so `absolute inset-0` covers the whole surface including
// the floating palette. The header + TabBar live outside <main>, so they
// stay live — the user can still switch tabs or navigate away.
//
// z-overlay, NOT z-modal: everything this must cover inside <main>
// (panels / toolbars / chrome) sits at 40 or below, while the
// EditorHeader is z-modal — an equal z-modal here let this later-DOM
// overlay paint over the header's site switcher, so the one menu
// that navigates away from a failed load opened invisibly behind it.
//
// Loading takes every press from the first frame but shows nothing for
// TAB_LOAD_SKELETON_DELAY_MS, so a tab that loads at once never flashes;
// after that, the skeleton shaped like the tab's content (TabLoadSkeleton,
// `skeleton` naming the shape) fades in over the placeholder (Work Tracker
// 2026). Nothing a reader needs is drawn: "Loading tab…" is for a screen
// reader, from the first frame.
export function TabLoadOverlay({
  state,
  onRetry,
  skeleton = 'canvas',
}: {
  state: 'loading' | 'error';
  onRetry: () => void;
  /** The shape of the content coming: an editor's canvas, board, page or page column. */
  skeleton?: TabSkeletonShape;
}) {
  if (state === 'error') {
    // The opaque backdrop both hides the misleading empty canvas behind
    // it and captures pointer events (default pointer-events: auto), so
    // clicks can't reach the palette / canvas. ApiErrorPage supplies the
    // card + Retry on top.
    return (
      <div className="absolute inset-0 z-[var(--z-overlay)] bg-slate-50 dark:bg-slate-950">
        <ApiErrorPage
          onRetry={onRetry}
          title="Couldn’t load this tab"
          message="We couldn’t reach the server to load this tab’s contents. Your work is safe. Check your connection and try again."
          retryLabel="Retry"
        />
      </div>
    );
  }
  return <TabLoadingOverlay skeleton={skeleton} />;
}

function TabLoadingOverlay({ skeleton }: { skeleton: TabSkeletonShape }) {
  const shown = useShownAfter(TAB_LOAD_SKELETON_DELAY_MS);
  return (
    <div
      data-tab-load-overlay=""
      aria-busy="true"
      className="absolute inset-0 z-[var(--z-overlay)]"
    >
      <p role="status" className="sr-only">
        Loading tab…
      </p>
      {shown ? <TabLoadSkeleton shape={skeleton} /> : null}
    </div>
  );
}
