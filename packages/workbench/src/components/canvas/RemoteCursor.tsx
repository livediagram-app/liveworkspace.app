'use client';

import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PictureDisc } from '@liveworkspace/ui';
import { IDENTITY_FILL } from '@liveworkspace/ui/identity-fill';
import { initialsOf } from '@liveworkspace/model-core/names';
import { useCursorsNearPointer } from '../../hooks/canvas/useCursorsNearPointer';
import { useHideCursors } from '../../hooks/collab/useHideCursors';
import { useCanvasZoom } from './CanvasZoomContext';
import {
  CURSOR_REST_MS,
  glideStep,
  prefersReducedMotion,
  type GlidePoint,
} from '../../lib/cursor-glide';
import { setDrawnCursors } from '../../lib/drawn-cursors';

// Another participant's cursor on the canvas: the arrow in their colour and the pill with their name (and their
// picture, liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures", only when there is one).

/** One remote cursor as the canvas draws it: canvas coordinates, joined with the person's name and colour. */
export type RemoteCursorRow = {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  picture?: string;
};

/** The product's identity fill (its identity-fill.ts `identityVars`): both shades of a colour as CSS variables. */
export type PaintIdentity = (color: string) => CSSProperties;

const CURSOR_PICTURE_PX = 14;

// Position is in canvas coords (so the cursor pans + zooms with the canvas), placed by transform alone, and the SVG +
// name pill are counter-scaled so they keep their on-screen size at any zoom, the same trick the badges and plus buttons use.
// It never takes a pointer: `pointer-events-none` lets every click through to what is beneath, faded or not.
// Memoised: one cursor stepping aside re-renders that cursor, not the whole room.
export const RemoteCursor = memo(function RemoteCursor({
  cursor,
  zoom,
  paint,
  faded = false,
  live = false,
}: {
  cursor: RemoteCursorRow;
  zoom: number;
  paint: PaintIdentity;
  // Stepping aside for this screen's pointer (docs/specs/012-collaboration/collaborator-enhancements.md
  // "Cursors Step Aside").
  faded?: boolean;
  // A peer's live cursor (liveworkspace/docs/specs/011-workbench/peer-activity.md "Cursors glide and rest"): it
  // glides between the positions the room sends and rests after CURSOR_REST_MS still. A replayed one is placed as
  // given.
  live?: boolean;
}) {
  const node = useRef<HTMLDivElement>(null);
  const drawn = useRef<GlidePoint | null>(null);
  const frame = useRef<number | null>(null);
  const scale = `scale(${1 / zoom})`;
  // Each render puts the cursor where it was last sent; before paint, a live cursor is put back where it was drawn
  // and glides on from there, one transform a frame and no render, until it arrives.
  useLayoutEffect(() => {
    const place = (p: GlidePoint) => {
      if (node.current) node.current.style.transform = `translate(${p.x}px, ${p.y}px) ${scale}`;
    };
    const target = { x: cursor.x, y: cursor.y };
    const from = drawn.current;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (!live || !from || prefersReducedMotion() || (from.x === target.x && from.y === target.y)) {
      drawn.current = target;
      return;
    }
    place(from);
    let last = performance.now();
    const tick = (now: number) => {
      const step = glideStep(drawn.current ?? target, target, now - last);
      last = now;
      drawn.current = { x: step.x, y: step.y };
      place(step);
      frame.current = step.done ? null : requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [cursor.x, cursor.y, live, scale]);
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );
  // Resting: still for CURSOR_REST_MS, it fades low until it moves again.
  const [rest, setRest] = useState<{ x: number; y: number } | null>(null);
  const resting = live && rest !== null && rest.x === cursor.x && rest.y === cursor.y;
  useEffect(() => {
    if (!live) return;
    const at = { x: cursor.x, y: cursor.y };
    const id = window.setTimeout(() => setRest(at), CURSOR_REST_MS);
    return () => window.clearTimeout(id);
  }, [cursor.x, cursor.y, live]);
  return (
    <div
      ref={node}
      aria-hidden
      data-remote-cursor={cursor.id}
      data-faded={faded || undefined}
      data-resting={resting || undefined}
      className={`pointer-events-none absolute left-0 top-0 motion-safe:transition-opacity motion-safe:duration-long ${
        faded ? 'opacity-0' : resting ? 'opacity-30' : ''
      }`}
      style={{
        transform: `translate(${cursor.x}px, ${cursor.y}px) ${scale}`,
        transformOrigin: 'top left',
        zIndex: 40,
      }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill={cursor.color}
        stroke="white"
        strokeWidth="1"
      >
        <path d="M2 1 L14 8 L8 9 L11 14 L9 15 L6 10 L2 14 Z" />
      </svg>
      <span
        className={`absolute left-3 top-3 flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm ${IDENTITY_FILL}`}
        style={paint(cursor.color)}
      >
        {cursor.picture ? (
          <PictureDisc
            pictureUrl={cursor.picture}
            name=""
            size={CURSOR_PICTURE_PX}
            aria-hidden
            className="-ml-0.5 text-[7px]"
          >
            {initialsOf(cursor.name)}
          </PictureDisc>
        ) : null}
        {cursor.name}
      </span>
    </div>
  );
});

// Every remote cursor on the active tab, drawn inside the canvas's panned + zoomed wrapper. It reads the zoom
// itself (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the canvas"), so the layer around it takes
// no view, and it draws nothing while this screen hides participant cursors
// (docs/specs/012-collaboration/collaborator-enhancements.md "Hide Participant Cursors"). A cursor under or near
// this screen's own pointer fades out of the way until the pointer leaves ("Cursors Step Aside"); the anchor, a
// point at canvas (0, 0), is where the hit test reads the canvas's place on screen.
const NO_CURSORS: readonly RemoteCursorRow[] = [];

export function RemoteCursors({
  cursors,
  paint,
}: {
  cursors: readonly RemoteCursorRow[];
  paint: PaintIdentity;
}) {
  const zoom = useCanvasZoom();
  const { hidden } = useHideCursors();
  // Hidden draws no cursor, so the hook gets none and attaches no listener.
  const drawn = hidden ? NO_CURSORS : cursors;
  const anchor = useRef<HTMLDivElement>(null);
  const near = useCursorsNearPointer(drawn, zoom, anchor);
  // Whose cursors are drawn, for the reveal overlay's name tag (peer-activity.md "One name per person"); keyed by the
  // ids alone, so a cursor moving publishes nothing.
  const [owner] = useState(() => ({}));
  const ids = drawn.map((c) => c.id).join('\n');
  useEffect(() => {
    setDrawnCursors(owner, ids ? ids.split('\n') : []);
  }, [owner, ids]);
  useEffect(() => () => setDrawnCursors(owner, []), [owner]);
  if (drawn.length === 0) return null;
  return (
    <>
      <div ref={anchor} aria-hidden className="pointer-events-none absolute left-0 top-0 size-0" />
      {drawn.map((c) => (
        <RemoteCursor key={c.id} cursor={c} zoom={zoom} paint={paint} faded={near.has(c.id)} live />
      ))}
    </>
  );
}
