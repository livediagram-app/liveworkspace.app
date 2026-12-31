'use client';

// Catch Up's chart, "Above and Below the Line" (docs/specs/026-plan/catch-up.md "The chart"; blueprint catch-up.md C4):
// a column per day (or some hours), one button each, its cards stacked as blocks: moving along up from the line,
// needing a look down from under its name. One Tab stop; the arrow keys move between days and choose them.
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import {
  CATCH_UP_BLOCK_ROWS_MAX,
  CATCH_UP_BLOCK_ROWS_MAX_PHONE,
  catchUpBlocksShown,
  type CatchUpColumn,
  type CatchUpKindRow,
  type CatchUpSpan,
} from '@liveplanner/items';
import { KIND_BLOCK, KIND_ICON } from './catch-up-kinds';
import { columnLabel, columnName } from './catch-up-words';

// A 20px block and the 2px under it.
const ROW_PX = 22;
// The least rows the part over the line has, so a quiet range and the skeleton stand as tall as a usual one.
const ABOVE_ROWS_MIN = 4;
const PAD_PX = 4;
/** From this many columns, blocks go two to a row and show the icon alone: there is no room for a card's number. */
export const COMPACT_COLUMNS = 7;
/** The same on a phone, whose columns are narrower. */
export const COMPACT_COLUMNS_PHONE = 5;

const sidePx = (rows: number) => rows * ROW_PX + PAD_PX * 2 - 2;

// Outside the scroller's own padding, so a focus ring and the chosen day's border are never clipped.
const TRACK = 'relative -mx-4 flex gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-1';
const COLUMN = 'flex flex-1 basis-0 flex-col overflow-hidden rounded-[10px] border-2 text-left';
// More columns than this scroll sideways, and each is then wide enough for "Wed 16" under its border.
const FITTING_COLUMNS = 7;
const columnMin = (count: number) => (count > FITTING_COLUMNS ? 'min-w-13' : 'min-w-11');
const BAND = 'flex h-7 shrink-0 items-center justify-center px-0.5';

function Blocks({
  rows,
  perRow,
  rowsMax,
  refOf,
  side,
}: {
  rows: readonly CatchUpKindRow[];
  perRow: number;
  rowsMax: number;
  refOf: (itemId: string) => string;
  side: 'above' | 'below';
}) {
  const { shown, more } = catchUpBlocksShown(rows.length, perRow, rowsMax);
  return (
    <span
      // The first block is the nearest the line on both sides: over it, rows stack upwards.
      className={`flex w-full content-start gap-0.5 p-1 ${side === 'above' ? 'flex-wrap-reverse' : 'flex-wrap'}`}
    >
      {rows.slice(0, shown).map((row) => {
        const Icon = KIND_ICON[row.kind];
        return (
          <span
            key={row.itemId}
            data-catch-up-block={row.kind}
            className={`flex h-5 items-center justify-center gap-[3px] overflow-hidden rounded-[5px] px-0.5 text-[11px] font-bold leading-none ${perRow === 2 ? 'w-[calc(50%-1px)]' : 'w-full'} ${KIND_BLOCK[row.kind]}`}
          >
            <Icon size={12} className="shrink-0" />
            {perRow === 1 ? <span className="min-w-0 truncate">{refOf(row.itemId)}</span> : null}
          </span>
        );
      })}
      {more ? (
        <span
          data-catch-up-more={side}
          className="flex h-5 w-full items-center justify-center rounded-[5px] bg-slate-200 text-[11px] font-bold leading-none text-slate-800 dark:bg-slate-600 dark:text-slate-100"
        >
          +{more}
        </span>
      ) : null}
    </span>
  );
}

export function CatchUpChart({
  columns,
  picked,
  tabStop,
  phone,
  refOf,
  onPick,
}: {
  columns: readonly CatchUpColumn[];
  /** The chosen day's place, or null while a kind is listed instead. */
  picked: number | null;
  /** The day Tab lands on: the chosen one, or the last chosen. */
  tabStop: number;
  phone: boolean;
  refOf: (itemId: string) => string;
  onPick: (index: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const perRow = columns.length >= (phone ? COMPACT_COLUMNS_PHONE : COMPACT_COLUMNS) ? 2 : 1;
  const rowsMax = phone ? CATCH_UP_BLOCK_ROWS_MAX_PHONE : CATCH_UP_BLOCK_ROWS_MAX;
  // A phone's week leaves a column too narrow for the day's name at its usual size.
  const nameSize = phone && columns.length >= FITTING_COLUMNS ? 'text-[11px]' : 'text-[12px]';
  const rowsOf = (side: 'above' | 'below') =>
    Math.max(...columns.map((c) => catchUpBlocksShown(c[side].length, perRow, rowsMax).rows));
  const above = Math.max(ABOVE_ROWS_MIN, rowsOf('above'));
  const below = rowsOf('below');

  // More days than fit: opened with its chosen day in view.
  useLayoutEffect(() => {
    const el = track.current;
    const column = el?.children[tabStop];
    if (!el || !(column instanceof HTMLElement)) return;
    const left = column.offsetLeft;
    const right = left + column.offsetWidth;
    const pad = 16;
    if (left - pad < el.scrollLeft) el.scrollLeft = left - pad;
    else if (right + pad > el.scrollLeft + el.clientWidth)
      el.scrollLeft = right + pad - el.clientWidth;
  }, [tabStop]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const last = columns.length - 1;
    const to =
      e.key === 'ArrowLeft'
        ? Math.max(0, tabStop - 1)
        : e.key === 'ArrowRight'
          ? Math.min(last, tabStop + 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (to === null) return;
    e.preventDefault();
    // The arrows are the chart's here, never the canvas's nudge behind it.
    e.stopPropagation();
    onPick(to);
    const column = track.current?.children[to];
    if (column instanceof HTMLElement) column.focus({ preventScroll: true });
  };

  return (
    <div
      ref={track}
      role="group"
      aria-label={columns[0]?.unit === 'hour' ? 'Changes by hour' : 'Changes by day'}
      onKeyDown={onKeyDown}
      className={TRACK}
    >
      {columns.map((column, i) => {
        const on = picked === i;
        return (
          <button
            key={column.start}
            type="button"
            aria-pressed={on}
            aria-label={columnLabel(column)}
            tabIndex={i === tabStop ? 0 : -1}
            onClick={() => onPick(i)}
            data-catch-up-column={i}
            className={`${COLUMN} ${columnMin(columns.length)} group cursor-pointer transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 motion-reduce:transition-none dark:focus-visible:outline-brand-300 ${
              on
                ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-400/[0.12]'
                : 'border-transparent bg-slate-100/80 hover:bg-slate-200/70 active:bg-slate-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] dark:active:bg-white/[0.13]'
            }`}
          >
            <span
              aria-hidden
              className="flex w-full flex-col justify-end"
              style={{ height: sidePx(above) }}
            >
              <Blocks
                rows={column.above}
                perRow={perRow}
                rowsMax={rowsMax}
                refOf={refOf}
                side="above"
              />
            </span>
            <span
              aria-hidden
              className={`h-0.5 w-full shrink-0 ${on ? 'bg-brand-700 dark:bg-brand-400' : 'bg-slate-400 dark:bg-slate-500'}`}
            />
            <span
              aria-hidden
              className={`${BAND} w-full whitespace-nowrap font-semibold ${nameSize} ${
                on
                  ? 'bg-brand-700 text-white dark:bg-brand-600'
                  : 'bg-slate-200/60 text-slate-800 dark:bg-white/[0.05] dark:text-slate-100'
              }`}
            >
              {columnName(column)}
            </span>
            {below ? (
              <span aria-hidden className="block w-full" style={{ height: sidePx(below) }}>
                <Blocks
                  rows={column.below}
                  perRow={perRow}
                  rowsMax={rowsMax}
                  refOf={refOf}
                  side="below"
                />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** The chart while its range loads: its columns, as many and as tall as a usual one's. */
export function CatchUpChartSkeleton({ spans }: { spans: readonly CatchUpSpan[] }) {
  return (
    <div className={`${TRACK} !overflow-hidden`} data-catch-up-chart-skeleton="">
      {spans.map((span) => (
        <div
          key={span.start}
          className={`${COLUMN} ${columnMin(spans.length)} animate-pulse border-transparent bg-slate-100 motion-reduce:animate-none dark:bg-white/[0.05]`}
        >
          <span style={{ height: sidePx(ABOVE_ROWS_MIN) }} />
          <span className="h-0.5 bg-slate-200 dark:bg-white/[0.08]" />
          <span className={BAND} />
        </div>
      ))}
    </div>
  );
}
