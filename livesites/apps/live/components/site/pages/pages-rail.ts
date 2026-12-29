'use client';
// Whether the Pages sidebar is its slim rail (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the
// person's choice, kept in this browser, else the window's (a rail under 1200 px, where the frame needs the room).
import { useMediaQuery } from '@liveworkspace/ui';
import { siteEditorState, useSiteEditor } from '../site-editor-store';

export const PAGES_SIDEBAR_WIDE_WINDOW = 1200;
const WIDE = `(min-width: ${PAGES_SIDEBAR_WIDE_WINDOW}px)`;

/** Now, outside React (a command, a key). */
export function pagesRail(): boolean {
  const chosen = siteEditorState().pagesCollapsed;
  if (chosen !== null) return chosen;
  return typeof window !== 'undefined' && !window.matchMedia(WIDE).matches;
}

export function usePagesRail(): boolean {
  const chosen = useSiteEditor((s) => s.pagesCollapsed);
  const wide = useMediaQuery(WIDE);
  return chosen ?? !wide;
}
