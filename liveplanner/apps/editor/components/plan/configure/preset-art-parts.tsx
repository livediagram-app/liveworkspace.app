// The parts every Configure preset drawing is made of (docs/specs/026-plan/plan-board.md "Configure"): the dialog
// hero's tokens for the board itself (its soft columns and lanes, its cards as plates with a hairline), and a small
// set of hues from the product's palette, each a light shade with its dark pair, for what makes a preset its own (a
// person's colour, a priority's, a label's, the idea's glyph). Pure drawing, no state. viewBox 0 0 80 56.
import type { ReactNode } from 'react';

/** The hues a drawing's own parts take: a Tailwind text colour with its dark pair, drawn in currentColor. */
export const HUE = {
  red: 'text-red-500 dark:text-red-400',
  orange: 'text-orange-500 dark:text-orange-400',
  amber: 'text-amber-500 dark:text-amber-400',
  emerald: 'text-emerald-500 dark:text-emerald-400',
  teal: 'text-teal-500 dark:text-teal-400',
  sky: 'text-sky-500 dark:text-sky-400',
  indigo: 'text-indigo-500 dark:text-indigo-400',
  violet: 'text-violet-500 dark:text-violet-400',
  pink: 'text-pink-500 dark:text-pink-400',
  slate: 'text-slate-400 dark:text-slate-600',
  brand: 'text-brand-600 dark:text-brand-400',
} as const;
export type Hue = keyof typeof HUE;

const SOFT = 'var(--hero-soft)';
// A card's face: white in light (the hero's plate), slate 700 in dark, where the plate sits too near the columns.
const CARD_FILL = 'fill-white dark:fill-slate-700';
const LINE = 'var(--hero-line)';

/** A board column: a soft panel from the top to the foot. */
export function Column({ x, w = 22 }: { x: number; w?: number }) {
  return <rect x={x} y={4} width={w} height={48} rx={3} fill={SOFT} />;
}

/** A swimlane across the board, soft, or tinted in a hue. */
export function Lane({ y, h = 14, hue }: { y: number; h?: number; hue?: Hue }) {
  return hue ? (
    <rect
      x={3}
      y={y}
      width={74}
      height={h}
      rx={2.5}
      fill="currentColor"
      fillOpacity={0.16}
      className={HUE[hue]}
    />
  ) : (
    <rect x={3} y={y} width={74} height={h} rx={2.5} fill={SOFT} />
  );
}

/** A card: a plate with a hairline, its type's strip down the left in a hue when given, and what it carries. */
export function Card({
  x,
  y,
  w = 18,
  h = 7,
  strip,
  children,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  strip?: Hue;
  children?: ReactNode;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={1.5}
        // The hero's plate in light; lifted on a dark board so a card still stands off its column.
        className={CARD_FILL}
        stroke={LINE}
        strokeWidth={0.6}
      />
      {strip ? (
        <rect
          x={x + 0.6}
          y={y + 0.6}
          width={1.8}
          height={h - 1.2}
          rx={0.9}
          fill="currentColor"
          className={HUE[strip]}
        />
      ) : null}
      {children}
    </g>
  );
}

/** A solid shape in a hue (a dot, a chip, a glyph's body). */
export function Tint({ hue, children }: { hue: Hue; children: ReactNode }) {
  return (
    <g fill="currentColor" className={HUE[hue]}>
      {children}
    </g>
  );
}

/** A hue's soft disc behind a glyph: the idea at a glance, on the right of a sorted board. */
export function Badge({
  hue,
  cx = 64.5,
  cy = 28,
  children,
}: {
  hue: Hue;
  cx?: number;
  cy?: number;
  children: ReactNode;
}) {
  return (
    <g className={HUE[hue]}>
      <circle cx={cx} cy={cy} r={12} fill="currentColor" fillOpacity={0.16} />
      {children}
    </g>
  );
}

/** Two columns of four cards on the left, as a sorted board shows them: the top card its hue's strip, the rest fading,
 *  each carrying `mark(row)` (its due pill, its priority, its size). `heights` sizes the cards top to bottom. */
export function SortedColumns({
  hue,
  heights = [7, 7, 7, 7],
  mark,
}: {
  hue: Hue;
  heights?: readonly number[];
  mark?: (row: number, x: number, y: number, h: number) => ReactNode;
}) {
  const ys: number[] = [];
  let y = 7;
  for (const h of heights) {
    ys.push(y);
    y += h + 3;
  }
  return (
    <>
      <Column x={4} w={21} />
      <Column x={28} w={21} />
      {[6, 30].map((x) =>
        heights.map((h, row) => (
          <g key={`${x}-${row}`} opacity={row === 0 ? 1 : 1 - row * 0.18}>
            <Card x={x} y={ys[row]!} w={17} h={h} {...(row === 0 ? { strip: hue } : {})}>
              {mark?.(row, x, ys[row]!, h)}
            </Card>
          </g>
        )),
      )}
    </>
  );
}
