// A Sheet preset's drawing (docs/specs/026-plan/configure.md "Sheet presets"): a small sheet showing the set-up, each
// its own at a glance. The header row in the brand, frozen above a dashed line; frozen columns tinted; the rows
// carrying what such a sheet holds: a list's names, a tracker's status dots, a budget's figures ruled to a total, an
// inventory's stock bars (low ones orange), roomy rows with a caret, a page's lines of words. Drawn on the dialog
// hero's tokens with the product palette's hues, as a board preset's is (PresetArt). Decorative: aria-hidden.
import type { ReactNode } from 'react';
import { HERO_TOKEN_STYLE } from '@liveworkspace/ui/dialog-hero';
import { HUE, Tint } from '@/components/plan/configure/preset-art-parts';
import type { SheetPresetId } from './sheet-presets';

const LINE = 'var(--hero-line)';
const CELL = 'fill-white dark:fill-slate-700';

type Grid = { rows: number; rowH: number; grid: boolean; frozenCols: number; header: boolean };

const COL_X = [5, 23, 41, 59] as const;
const COL_W = 17;

// The sheet: a header row in the brand, then `rows` rows of four cells, `mark(row, col, x, y)` in each.
function Sheet({
  rows,
  rowH,
  grid,
  frozenCols,
  header,
  mark,
}: Grid & { mark?: (row: number, col: number, x: number, y: number) => ReactNode }) {
  const top = 5;
  const bodyTop = top + 7;
  const bottom = bodyTop + rows * rowH;
  return (
    <>
      {frozenCols ? (
        <Tint hue="brand">
          <rect
            x={4}
            y={top - 1}
            width={COL_X[frozenCols - 1]! + COL_W - 3}
            height={bottom - top + 2}
            rx={2}
            fillOpacity={0.14}
          />
        </Tint>
      ) : null}
      {COL_X.map((x) => (
        <rect
          key={`h${x}`}
          x={x}
          y={top}
          width={COL_W}
          height={6}
          rx={1.2}
          fill="currentColor"
          className={HUE.brand}
        />
      ))}
      {Array.from({ length: rows }, (_, r) =>
        COL_X.map((x, c) => (
          <g key={`${r}-${c}`}>
            {grid ? (
              <rect
                x={x}
                y={bodyTop + r * rowH}
                width={COL_W}
                height={rowH - 1}
                rx={1}
                className={CELL}
                stroke={LINE}
                strokeWidth={0.5}
              />
            ) : null}
            {mark?.(r, c, x, bodyTop + r * rowH)}
          </g>
        )),
      )}
      {header ? (
        <line
          x1={3}
          x2={77}
          y1={bodyTop - 0.5}
          y2={bodyTop - 0.5}
          stroke="currentColor"
          className={HUE.brand}
          strokeWidth={1}
          strokeDasharray="2 1.5"
        />
      ) : null}
    </>
  );
}

const word = (x: number, y: number, w: number) => (
  <rect x={x + 2} y={y + 2.6} width={w} height={2} rx={1} fill={LINE} />
);

const DRAWINGS: Record<SheetPresetId, () => ReactNode> = {
  // Simple List: plain rows, a name in each first cell.
  'simple-list': () => (
    <Sheet
      rows={5}
      rowH={8}
      grid
      frozenCols={0}
      header
      mark={(r, c, x, y) => (c === 0 ? word(x, y, 9 + (r % 3) * 2) : null)}
    />
  ),
  // Tracker: compact rows, the first column frozen, a status dot per task (done, doing, waiting).
  tracker: () => (
    <Sheet
      rows={6}
      rowH={6.5}
      grid
      frozenCols={1}
      header
      mark={(r, c, x, y) =>
        c === 0 ? (
          word(x, y - 1, 10)
        ) : c === 3 ? (
          <Tint hue={(['emerald', 'amber', 'slate', 'emerald', 'amber', 'slate'] as const)[r]!}>
            <circle cx={x + 8.5} cy={y + 2.75} r={2} />
          </Tint>
        ) : null
      }
    />
  ),
  // Budget: no gridlines, figures right-aligned, a total ruled in green.
  budget: () => (
    <>
      <Sheet
        rows={5}
        rowH={8}
        grid={false}
        frozenCols={0}
        header
        mark={(_r, c, x, y) =>
          c === 0 ? (
            word(x, y, 10)
          ) : c >= 2 ? (
            <Tint hue={c === 3 ? 'emerald' : 'slate'}>
              <rect x={x + 7} y={y + 2.6} width={8} height={2} rx={1} />
            </Tint>
          ) : null
        }
      />
      <Tint hue="emerald">
        <rect x={41} y={52} width={35} height={1.4} rx={0.7} />
      </Tint>
    </>
  ),
  // Inventory: compact rows, two columns frozen, a stock bar each, the low ones orange.
  inventory: () => (
    <Sheet
      rows={6}
      rowH={6.5}
      grid
      frozenCols={2}
      header
      mark={(r, c, x, y) => {
        if (c < 2) return word(x, y - 1, c === 0 ? 6 : 10);
        if (c !== 3) return null;
        const w = [12, 3, 9, 13, 2, 7][r]!;
        return (
          <Tint hue={w < 5 ? 'orange' : 'teal'}>
            <rect x={x + 2} y={y + 1.5} width={w} height={2.6} rx={1} />
          </Tint>
        );
      }}
    />
  ),
  // Roomy Entry: tall rows, a caret waiting in the next empty cell.
  'roomy-entry': () => (
    <Sheet
      rows={3}
      rowH={13}
      grid
      frozenCols={0}
      header
      mark={(r, c, x, y) =>
        r < 2 && c < 2 ? (
          word(x, y + 3, 10)
        ) : r === 2 && c === 0 ? (
          <Tint hue="violet">
            <rect x={x + 3} y={y + 3} width={1.2} height={6.5} rx={0.6} />
          </Tint>
        ) : null
      }
    />
  ),
  // Clean Page: no grid, no frozen line, a heading and lines of words.
  'clean-page': () => (
    <>
      <Tint hue="indigo">
        <rect x={6} y={8} width={30} height={4} rx={2} />
      </Tint>
      {[18, 25, 32, 39, 46].map((y, i) => (
        <rect
          key={y}
          x={6}
          y={y}
          width={i === 4 ? 40 : 66 - (i % 2) * 8}
          height={2.4}
          rx={1.2}
          fill={LINE}
        />
      ))}
    </>
  ),
};

export function SheetPresetArt({ id, className }: { id: SheetPresetId; className?: string }) {
  return (
    <svg
      viewBox="0 0 80 56"
      className={`[color-scheme:light] dark:[color-scheme:dark] ${className ?? ''}`}
      style={HERO_TOKEN_STYLE}
      aria-hidden="true"
      data-preset-art={id}
    >
      <rect width={80} height={56} fill="var(--hero-paper)" />
      {DRAWINGS[id]()}
    </svg>
  );
}
