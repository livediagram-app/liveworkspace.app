import { useEffect, useEffectEvent, useRef } from 'react';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
import { getActiveArticle, type ActiveArticle } from '@/lib/article/article-editor-store';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';

// Ms after the writing takes the focus that the caret's page settling still moves the writing zoom there: the
// caret's page is read a frame after the tap places the caret (ArticleEditor), so the focus lands naming the
// article's first page; the page it names in the moment after is the one framed.
const FOCUS_SETTLE_MS = 500;
// Ms the caret may be away from the writing before the view goes back to the page: the caret hops out and back as the
// writing's bar runs a command (docs/specs/007-editor/article-pages.md "Back to the page").
export const LEAVE_WRITING_GRACE_MS = 300;

// Whether focus now rests on nothing of the person's choosing: nothing, the page, or the canvas, never a field, a
// menu, a sheet or a dialog (they keep the writing zoom while they are open).
export function focusLeftForNothing(el: Element | null): boolean {
  if (!el || el === document.body || el === document.documentElement) return true;
  if (el instanceof HTMLElement && el.isContentEditable) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return false;
  if (el instanceof HTMLSelectElement) return false;
  return !el.closest(
    '[role="menu"],[role="dialog"],[role="listbox"],[role="toolbar"],[data-page-toolbar]',
  );
}

// The writing zoom (docs/specs/007-editor/article-pages.md "The writing zoom"): on a touch screen, the writing taking
// the caret zooms its page (an article page or a card) in so its words read at least 16 px, around the caret; once
// the writing is left for nothing else, the page is framed whole again.
export function useWritingZoom(
  view: Pick<PagesModeView, 'readPage' | 'leaveWriting'>,
  active: ActiveArticle | null,
): void {
  const mobile = useIsMobileViewport();
  const touch = useCoarsePointer();
  const on = mobile || touch;
  const focusedPage = active?.focused ? active.pageId : null;
  const focusArrived = useRef(0);
  // The caret is read a frame on: a tap focuses the writing before the browser places its caret.
  const zoomIn = useEffectEvent((pageId: string) => {
    const at = getActiveArticle()?.handle.caretCanvas?.() ?? undefined;
    view.readPage(pageId, at);
  });
  useEffect(() => {
    if (!on || !focusedPage) {
      focusArrived.current = 0;
      return;
    }
    const now = performance.now();
    if (focusArrived.current === 0) focusArrived.current = now;
    else if (now - focusArrived.current > FOCUS_SETTLE_MS) {
      // The writing carried the caret onto another page (typed past a page's foot, an arrow across the break, a tap
      // on another page of the same writing): that page is framed for writing too, its column's start in sight.
      const raf = requestAnimationFrame(() => zoomIn(focusedPage));
      return () => cancelAnimationFrame(raf);
    }
    // The caret a tap places lands after the focus: it is framed again as it moves, until the focus has settled.
    let raf = requestAnimationFrame(() => zoomIn(focusedPage));
    const settled = focusArrived.current + FOCUS_SETTLE_MS;
    const onSelection = () => {
      if (performance.now() > settled) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => zoomIn(focusedPage));
    };
    document.addEventListener('selectionchange', onSelection);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('selectionchange', onSelection);
    };
  }, [on, focusedPage]);
  const leave = useEffectEvent(() => {
    if (getActiveArticle()?.focused) return;
    if (!focusLeftForNothing(document.activeElement)) return;
    view.leaveWriting();
  });
  useEffect(() => {
    if (!on) return;
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(leave, LEAVE_WRITING_GRACE_MS);
    };
    document.addEventListener('focusout', check);
    document.addEventListener('focusin', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('focusout', check);
      document.removeEventListener('focusin', check);
    };
  }, [on]);
}
