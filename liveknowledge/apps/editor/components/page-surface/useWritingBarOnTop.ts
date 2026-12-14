'use client';

// Whether a page's formatting controls are the phone's writing bar, fixed along the top of the writing, rather than
// the top row's formatting bar (docs/specs/030-knowledgebase/page-surface.md "The formatting bar"): on a phone, and
// on any screen with no hover (a touch tablet), whose row beside the docked tree, Share and the account left the
// controls about 190 px at 768 px.
import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';

export function useWritingBarOnTop(): boolean {
  const phone = useIsMobileViewport();
  const touch = useCoarsePointer();
  return phone || touch;
}

// The band the writing bar spans: the page's top row (right of a docked page tree), the bar kept inside its height
// (a tablet's row is 48 px, a phone's 56), or the whole width where there is no row.
export function writingBarAcross(): { left: number; right: number; bottom: number } | null {
  const row = document.querySelector("[data-knowledge-top-row='page']");
  if (!row) return null;
  const r = row.getBoundingClientRect();
  return r.width > 0 ? { left: r.left, right: r.right, bottom: r.bottom } : null;
}
