'use client';

// Cursors on a Board or a Sheet tab (docs/specs/012-collaboration/README.md "Cursors on board and sheet tabs"): laid
// over the page's content, as the canvas's are over the canvas, with the shared RemoteCursor so they glide and rest
// like the other editors'. Each one is placed on this screen's copy of the card or column it was over, else at its
// point (lib/content-cursor.ts); and this person's pointer over the page is sent the same way. The layer is the
// content's last child, pointer-events-none, so it measures against its parent and takes no click.
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { RemoteCursors } from '@liveworkspace/workbench/components/canvas/RemoteCursor';
import { CanvasZoomProvider } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { identityVars } from '@liveplanner/ui';
import { usePeerCursorRows } from '@/hooks/collab/usePeerRows';
import { createPeerMotion, type PeerRowsSource } from '@/lib/peer-motion';
import type { PlanCursorSpace } from '@/lib/plan-cursors';
import { cursorInContent, placeInContent, type ContentCursor } from '@/lib/content-cursor';

type ContentCursorsValue = {
  peers: PeerRowsSource;
  send: (cursor: ContentCursor | null, space: PlanCursorSpace) => void;
};

const ContentCursorsContext = createContext<ContentCursorsValue | null>(null);

/** The editor's peers and its sender, for the page that draws cursors. Absent (a share view, an export): none. */
export function ContentCursorsProvider({
  peers,
  send,
  children,
}: {
  peers: PeerRowsSource;
  send: ContentCursorsValue['send'];
  children: ReactNode;
}) {
  const sendRef = useLatest(send);
  const value = useMemo<ContentCursorsValue>(
    () => ({ peers, send: (cursor, space) => sendRef.current(cursor, space) }),
    [peers, sendRef],
  );
  return <ContentCursorsContext.Provider value={value}>{children}</ContentCursorsContext.Provider>;
}

/** The cursor layer of a Board's grid or a Sheet's content. `scale`: what the page is drawn at on screen (a Sheet's
 * zoom, a CSS scale the mapping reads for itself), so the cursors keep their own size. */
export function PlanContentCursors({ scale = 1 }: { scale?: number }) {
  const ctx = use(ContentCursorsContext);
  // The content this layer sits in: a callback ref's parent, kept as state so the render may read it.
  const [content, setContent] = useState<HTMLElement | null>(null);
  const rows = usePeerCursorRows(ctx?.peers ?? NO_PEERS, 'content');
  const send = ctx?.send;

  // This person's pointer over the page, sent in the page's terms; leaving it takes the cursor away.
  useEffect(() => {
    if (!content || !send) return;
    const onMove = (e: PointerEvent) =>
      send(
        cursorInContent(
          content,
          { x: e.clientX, y: e.clientY },
          e.target instanceof Element ? e.target : null,
        ),
        'content',
      );
    const onLeave = () => send(null, 'content');
    content.addEventListener('pointermove', onMove, { passive: true });
    content.addEventListener('pointerleave', onLeave);
    return () => {
      content.removeEventListener('pointermove', onMove);
      content.removeEventListener('pointerleave', onLeave);
    };
  }, [content, send]);

  const placed = useMemo(
    () => (content ? rows.map((row) => ({ ...row, ...placeInContent(content, row) })) : []),
    [content, rows],
  );

  // Only where the tab's cursors live in its page: a board or sheet on a canvas tab leaves them to the canvas.
  if (!ctx || ctx.peers.cursorSpace !== 'content') return null;
  return (
    <div
      ref={(el) => setContent(el?.parentElement ?? null)}
      aria-hidden
      data-plan-content-cursors=""
      className="pointer-events-none absolute inset-0 z-30 overflow-visible"
    >
      {/* Counter-scaled by the page's own scale, as the canvas's are by its zoom: they draw at their own size. */}
      <CanvasZoomProvider zoom={scale}>
        <RemoteCursors cursors={placed} paint={identityVars} />
      </CanvasZoomProvider>
    </div>
  );
}

// No editor around: a source that draws nothing.
const NO_PEERS: PeerRowsSource = {
  motion: createPeerMotion(),
  livePresenceById: new Map(),
  selfId: '',
  activeId: '',
  cursorsHidden: true,
  cursorSpace: 'none',
};
