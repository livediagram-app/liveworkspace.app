'use client';

// Rename Page from the command palette or the page's own menu (docs/specs/030-knowledgebase/knowledgebases-and-pages.md
// "Row menu"): the page is renamed in its row, which may not be drawn (the tree folded to its rail, on Recent, or shut
// away in the phone's sheet). `reveal` brings the tree out first; the request is handed to the tree once it is drawn,
// since a tree takes the value it mounts with as no request.
import { useEffect, useRef, useState } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

/** The rename count for the tree: `nonce`, a frame after `reveal` ran for it. */
export function useRenameReveal(nonce: number, reveal: () => void): number {
  const [ready, setReady] = useState(nonce);
  const seen = useRef(nonce);
  const latest = useLatest(reveal);
  useEffect(() => {
    if (seen.current === nonce) return;
    seen.current = nonce;
    latest.current();
    // What was revealed has drawn the tree by the next frame.
    const frame = requestAnimationFrame(() => setReady(nonce));
    return () => cancelAnimationFrame(frame);
  }, [nonce, latest]);
  return ready;
}
