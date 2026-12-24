'use client';

// A board's Layout (docs/specs/026-plan/board-layouts.md "Configure Board"): Columns or Rows. In Configure Board the
// first group, two tiles each with a small drawing, its name and a line (left out on a phone); in the element menu an
// option list. A press sets the layout at once, one element edit Undo puts back; a board's Columns settings and its
// Rows settings both stay, so going back restores it as it was.
import type { ShapeElement } from '@liveplanner/project';
import { BOARD_LAYOUTS, boardLayoutOf, withLayout, type BoardLayout } from '@liveplanner/items';
import { OptionRows } from '@/components/plan/OptionRows';
import { useBoard } from '@/components/palette/use-board-setup';
import { ConfigureGroup, TILE, TILE_ON, TILE_REST } from './configure-parts';

const LAYOUTS: Record<BoardLayout, { name: string; line: string }> = {
  columns: { name: 'Columns', line: 'Cards move left to right' },
  rows: { name: 'Rows', line: 'Dense rows with every field' },
};

// The drawings, 120 by 76: three columns of cards; two sections of rows, each row led by a tick circle, the first
// ticked.
function LayoutArt({ layout }: { layout: BoardLayout }) {
  const card = 'fill-white dark:fill-slate-700';
  const line = 'fill-slate-200 stroke-slate-200 dark:fill-slate-600 dark:stroke-slate-600';
  return (
    <svg
      viewBox="0 0 120 76"
      aria-hidden
      className="mb-[7px] block w-full rounded-[7px] bg-slate-100 dark:bg-slate-800"
    >
      {layout === 'columns' ? (
        <>
          <g className={card}>
            <rect x="8" y="8" width="31" height="60" rx="4" />
            <rect x="44.5" y="8" width="31" height="60" rx="4" />
            <rect x="81" y="8" width="31" height="60" rx="4" />
          </g>
          <path
            d="M13 14h13M49.5 14h13M86 14h13"
            className="stroke-brand-500"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <g className={line}>
            <rect x="12" y="22" width="23" height="11" rx="2" />
            <rect x="12" y="37" width="23" height="11" rx="2" />
            <rect x="48.5" y="22" width="23" height="11" rx="2" />
            <rect x="85" y="22" width="23" height="11" rx="2" />
            <rect x="85" y="37" width="23" height="11" rx="2" />
          </g>
        </>
      ) : (
        <>
          <rect x="8" y="8" width="104" height="60" rx="5" className={card} />
          <g className="fill-brand-100 dark:fill-brand-500/25">
            <rect x="13" y="13" width="94" height="10" rx="3" />
            <rect x="13" y="43" width="94" height="10" rx="3" />
          </g>
          <circle cx="20" cy="30" r="3.5" className="fill-brand-500" />
          <g className="fill-none stroke-slate-400 dark:stroke-slate-500" strokeWidth="1.5">
            <circle cx="20" cy="38" r="3" />
            <circle cx="20" cy="60" r="3" />
          </g>
          <path
            d="M29 30h34M75 30h12M96 30h6M29 38h26M75 38h12M96 38h6M29 60h40M75 60h12M96 60h6"
            className={line}
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

// Configure Board's Layout group.
export function BoardLayoutPicker({ element }: { element: ShapeElement }) {
  const board = useBoard(element);
  if (!board) return null;
  const { setup, set } = board;
  const now = boardLayoutOf(setup);
  return (
    <ConfigureGroup title="Layout">
      <div className="grid grid-cols-[repeat(2,minmax(0,184px))] gap-2.5 max-sm:grid-cols-2 max-sm:gap-2">
        {BOARD_LAYOUTS.map((l) => {
          const on = l === now;
          return (
            <button
              key={l}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (!on) set(withLayout(setup, l), 'Layout');
              }}
              className={`${TILE} flex-col gap-0.5 rounded-[11px] p-2 pb-[11px] max-sm:p-1.5 max-sm:pb-2.5 ${
                on ? `${TILE_ON} ring-1 ring-brand-400 dark:ring-brand-500/70` : TILE_REST
              }`}
            >
              <LayoutArt layout={l} />
              <span
                className={`px-1 text-[13px] font-semibold ${on ? 'text-brand-700 dark:text-brand-300' : 'text-slate-800 dark:text-slate-100'}`}
              >
                {LAYOUTS[l].name}
              </span>
              <span className="px-1 text-[11px] leading-snug text-slate-500 max-sm:hidden dark:text-slate-400">
                {LAYOUTS[l].line}
              </span>
            </button>
          );
        })}
      </div>
    </ConfigureGroup>
  );
}

// The element menu's Layout flyout.
export function BoardLayoutOptions({ element }: { element: ShapeElement }) {
  const board = useBoard(element);
  if (!board) return null;
  const { setup, set } = board;
  return (
    <OptionRows
      kind="single"
      label="Layout"
      className="mx-3 my-1.5"
      selected={boardLayoutOf(setup)}
      rows={BOARD_LAYOUTS.map((l) => ({
        id: l,
        label: LAYOUTS[l].name,
        detail: LAYOUTS[l].line,
      }))}
      onPick={(l) => {
        if (l !== boardLayoutOf(setup)) set(withLayout(setup, l as BoardLayout), 'Layout');
      }}
    />
  );
}

export const layoutName = (layout: BoardLayout) => LAYOUTS[layout].name;
