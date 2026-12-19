import type { ArrowDropHighlight as Highlight } from '../../lib/arrow-drop-zone';

// How far the outline stands off the shape, in screen pixels, so it reads as a ring around the shape
// rather than a second border on it.
const RING_GAP_PX = 4;

// The shape an arrow being drawn will attach to, outlined (livediagram
// docs/specs/008-canvas/canvas-and-palette.md "Drop zones while drawing"): a brand ring a few pixels
// off its box, turned with it, over a faint brand wash. Drawn in fixed client coordinates by the
// canvas's guide overlay, which knows where canvas (0, 0) is on screen; takes no pointer.
export function ArrowDropHighlight({
  box,
  origin,
  zoom,
}: {
  box: Highlight;
  origin: { left: number; top: number };
  zoom: number;
}) {
  const width = box.width * zoom + RING_GAP_PX * 2;
  const height = box.height * zoom + RING_GAP_PX * 2;
  const cx = origin.left + (box.x + box.width / 2) * zoom;
  const cy = origin.top + (box.y + box.height / 2) * zoom;
  return (
    <svg
      aria-hidden
      data-arrow-drop-highlight=""
      className="pointer-events-none fixed inset-0 z-[var(--z-chrome)] h-screen w-screen"
    >
      <rect
        x={cx - width / 2}
        y={cy - height / 2}
        width={width}
        height={height}
        rx={6}
        transform={box.rotation ? `rotate(${box.rotation} ${cx} ${cy})` : undefined}
        fill="var(--color-brand-500)"
        fillOpacity={0.08}
        stroke="var(--color-brand-500)"
        strokeWidth={2}
      />
    </svg>
  );
}
