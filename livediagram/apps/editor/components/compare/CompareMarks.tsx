'use client';

// The marks over Compare Versions' picture (docs/specs/013-workspace/compare-versions.md "How a change is drawn";
// blueprint CV22, CV7): a ring per changed element in its first kind's colour on a halo of the paper, dashed for a
// removal, an arrow's mark along its line, a move's faint outline where it was and its trail, and a badge per kind. In
// the tab's coordinates, like the picture; strokes and badges keep their screen size through `--compare-ci` (one over
// the zoom), which the viewport sets, so a zoom re-renders nothing here.
import { memo } from 'react';
import type { CompareEntry, Pt } from './compare-model';
import type { ViewBox } from './compare-picture';
import {
  BADGE_RADIUS_PX,
  BADGE_STEP_PX,
  COMPARE_PAD_PX,
  MARK_STYLES,
  markColour,
} from './compare-marks';
import type { MarkKind } from './compare-model';

const px = (n: number) => `calc(var(--compare-ci, 1) * ${n}px)`;
const dash = (a: number, b: number) => `${px(a)} ${px(b)}`;

/** A kind's glyph in a 12 by 12 box, in `colour`. */
export function MarkGlyph({ kind, colour }: { kind: MarkKind; colour: string }) {
  const { stroke, fill } = MARK_STYLES[kind].glyph;
  return (
    <>
      {stroke ? (
        <path
          d={stroke}
          fill="none"
          stroke={colour}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {fill ? <path d={fill} fill={colour} /> : null}
    </>
  );
}

const centre = (b: { x: number; y: number; width: number; height: number }): Pt => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});

/** Where the line from `b`'s centre toward `p` leaves `b`. */
function edgeToward(b: { x: number; y: number; width: number; height: number }, p: Pt): Pt {
  const c = centre(b);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const t = Math.min(
    1,
    dx === 0 ? Infinity : b.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : b.height / 2 / Math.abs(dy),
  );
  return { x: c.x + dx * t, y: c.y + dy * t };
}

/** A move's trail, from the edge of where it was to the edge of where it is, so its head never sits on the label; none
 *  where the two places overlap too much to leave a gap between them (the dashed outline shows the move alone). */
export function trailOf(
  was: { x: number; y: number; width: number; height: number },
  is: { x: number; y: number; width: number; height: number },
): { from: Pt; to: Pt } | null {
  const from = edgeToward(was, centre(is));
  const to = edgeToward(is, centre(was));
  const a = centre(was);
  const b = centre(is);
  // The gap runs the same way as the move, or the boxes overlap along it.
  return (to.x - from.x) * (b.x - a.x) + (to.y - from.y) * (b.y - a.y) > 0 ? { from, to } : null;
}

const points = (route: Pt[]) => route.map((p) => `${p.x},${p.y}`).join(' ');

function EntryMark({
  entry,
  surface,
  paper,
  selected,
}: {
  entry: CompareEntry;
  surface: 'light' | 'dark';
  paper: string;
  selected: boolean;
}) {
  const kind = entry.kinds[0] ?? 'changed';
  const colour = markColour(kind, surface);
  const removed = kind === 'removed';
  const width = selected ? 5 : 3;
  const line = {
    fill: 'none',
    stroke: colour,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: {
      strokeWidth: px(width),
      ...(removed ? { strokeDasharray: dash(7, 5) } : {}),
    },
  };
  const halo = {
    fill: 'none',
    stroke: paper,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: { strokeWidth: px(width + 5) },
  };
  const box = entry.box;
  const pad = COMPARE_PAD_PX;
  const ring = box
    ? {
        x: box.x - pad,
        y: box.y - pad,
        width: box.width + pad * 2,
        height: box.height + pad * 2,
        rx: 8,
      }
    : null;
  const moved = entry.fromBox && box ? trailOf(entry.fromBox, box) : null;
  return (
    <g data-compare-mark={entry.id} data-compare-kind={kind} data-selected={selected || undefined}>
      {entry.fromBox && box ? (
        <g opacity={0.6}>
          <rect
            x={entry.fromBox.x}
            y={entry.fromBox.y}
            width={entry.fromBox.width}
            height={entry.fromBox.height}
            rx={6}
            fill="none"
            stroke={markColour('moved', surface)}
            style={{ strokeWidth: px(1.5), strokeDasharray: dash(4, 4) }}
          />
          {moved ? (
            <line
              x1={moved.from.x}
              y1={moved.from.y}
              x2={moved.to.x}
              y2={moved.to.y}
              stroke={markColour('moved', surface)}
              markerEnd={`url(#compare-trail-${surface})`}
              style={{ strokeWidth: px(2), strokeDasharray: dash(2, 5) }}
            />
          ) : null}
        </g>
      ) : null}
      {entry.route ? (
        <>
          <polyline points={points(entry.route)} {...halo} />
          <polyline points={points(entry.route)} {...line} />
        </>
      ) : ring ? (
        <>
          {selected ? (
            <rect
              x={ring.x - 6}
              y={ring.y - 6}
              width={ring.width + 12}
              height={ring.height + 12}
              rx={12}
              fill="none"
              stroke={colour}
              opacity={0.35}
              style={{ strokeWidth: px(2) }}
            />
          ) : null}
          <rect {...ring} {...halo} />
          <rect {...ring} {...line} />
        </>
      ) : null}
      {box ? (
        // The badges at the ring's top-right corner, one per kind, kept at their screen size.
        <g transform={`translate(${box.x + box.width + pad} ${box.y - pad})`}>
          <g style={{ transform: 'scale(var(--compare-ci, 1))' }}>
            {entry.kinds.map((k, i) => (
              <g key={k} data-compare-badge={k} transform={`translate(${-i * BADGE_STEP_PX} 0)`}>
                <circle
                  r={BADGE_RADIUS_PX}
                  fill={markColour(k, surface)}
                  stroke={paper}
                  strokeWidth={2}
                />
                <g transform="translate(-6 -6)">
                  <MarkGlyph kind={k} colour={paper} />
                </g>
              </g>
            ))}
          </g>
        </g>
      ) : null}
    </g>
  );
}

export const CompareMarks = memo(function CompareMarks({
  entries,
  viewBox,
  surface,
  paper,
  selectedId,
}: {
  entries: readonly CompareEntry[];
  viewBox: ViewBox;
  surface: 'light' | 'dark';
  paper: string;
  selectedId: string | null;
}) {
  // The selected mark last, so it draws over its neighbours.
  const ordered = selectedId
    ? [...entries.filter((e) => e.id !== selectedId), ...entries.filter((e) => e.id === selectedId)]
    : entries;
  const trail = markColour('moved', surface);
  return (
    <svg
      data-compare-marks=""
      aria-hidden
      width={viewBox.width}
      height={viewBox.height}
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
    >
      <defs>
        <marker
          id={`compare-trail-${surface}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0 0L10 5L0 10z" fill={trail} />
        </marker>
      </defs>
      {ordered.map((entry) => (
        <EntryMark
          key={entry.id}
          entry={entry}
          surface={surface}
          paper={paper}
          selected={entry.id === selectedId}
        />
      ))}
    </svg>
  );
});
