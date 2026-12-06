'use client';

// Remembers the page the view rests on, per tab in this browser (lib/last-page, each paged editor's
// docs/specs/007-editor/pages-mode.md "Back to the page you were on"), shared by livedesign, livedocuments and
// liveknowledge, so the frame on landing on a tab of pages can go back to it. Follows the viewport store without
// rendering: a pan or zoom only restarts a timer, and the page is worked out once the view has settled.
import { useCallback, useLayoutEffect, useRef } from 'react';
import { debugLog } from '../../lib/debug-log';
import {
  LAST_PAGE_SETTLE_MS,
  pageNearestPoint,
  readLastPage,
  writeLastPage,
} from '../../lib/last-page';
import { computeViewportCenter } from '../../lib/viewport';
import type { PagesModeLastPage, PagesModeLastPageDeps, PagesModeRowPage } from './usePagesMode';

/** `remembered`: the remembered page among these, if it is still one of them. `arm`: the tab's landing frame has been
 *  made, so from now on the view is this tab's and where it rests is recorded (before it, the view may still be the
 *  last tab's). `storeKey` is lastPageKey for the active tab; absent, nothing is recorded or recalled. */
export function useLastPage<Page extends PagesModeRowPage>(
  deps: PagesModeLastPageDeps<Page>,
): PagesModeLastPage<Page> {
  const { on, storeKey, pages, canvasMainRef, viewport } = deps;
  const armedFor = useRef<string | null>(null);

  // A layout effect, so a tab switch records the last tab's page (its cleanup) before anything
  // frames the next tab.
  useLayoutEffect(() => {
    if (!on || !storeKey || !viewport || pages.length < 2) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const record = () => {
      timer = null;
      const canvas = canvasMainRef.current;
      if (armedFor.current !== storeKey || !canvas) return;
      const size = { width: canvas.offsetWidth, height: canvas.offsetHeight };
      const page = pageNearestPoint(pages, computeViewportCenter(size, viewport.get().offset));
      if (!page) return;
      writeLastPage(storeKey, page.id);
      debugLog('[page] last page recorded', { storeKey, page: page.id });
    };
    const settle = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(record, LAST_PAGE_SETTLE_MS);
    };
    // A reload straight after a move still keeps the page.
    const flush = () => {
      if (!timer) return;
      clearTimeout(timer);
      record();
    };
    const unsubscribe = viewport.subscribe(settle);
    window.addEventListener('pagehide', flush);
    return () => {
      unsubscribe();
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [on, storeKey, pages, canvasMainRef, viewport]);

  const remembered = useCallback(
    (from: readonly Page[]) => {
      const id = storeKey ? readLastPage(storeKey) : undefined;
      return id ? from.find((p) => p.id === id) : undefined;
    },
    [storeKey],
  );
  const arm = useCallback(() => {
    armedFor.current = storeKey ?? null;
  }, [storeKey]);
  return { remembered, arm };
}
