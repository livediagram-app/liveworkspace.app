// The page someone is on in Pages mode, its kind and its id (docs/specs/007-editor/pages-mode.md): set where
// the page view follows the page (usePagesMode), read when a shortcut or an export needs the page's id.
// One per browser tab; null off Pages mode or before any page is known.
import type { PageKind } from '@liveknowledge/document';

let current: PageKind | null = null;
// The page's id too: what Select All selects in Pages mode (select-all-ids.ts).
let currentPageId: string | null = null;

export function setCurrentPageKind(kind: PageKind | null, pageId: string | null = null): void {
  if (kind === current && pageId === currentPageId) return;
  currentPageId = pageId;
  current = kind;
}

/** The id of the page someone is on, read when it is needed (a shortcut), never rendered. */
export function currentPageIdNow(): string | null {
  return currentPageId;
}
