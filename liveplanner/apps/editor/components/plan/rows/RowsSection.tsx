'use client';

// One section of a Rows board (docs/specs/026-plan/board-layouts.md "Sections"): its head, a full-width bar on the
// column's tint that folds and unfolds it (chevron, colour, name, count), its rows, and Add Card at its foot. The whole
// section is the drop target a drag reads (data-plan-status, data-plan-lane; usePlanCardDrag dropSlotAt), so a row let
// go over its head lands first in it, and a folded or empty section still takes one.
import { memo, type ReactNode } from 'react';
import { ChevronDownIcon, SettingsIcon } from '@liveplanner/ui';
import type { Item } from '@liveplanner/items';
import { cardRuns } from '../card-runs';
import { ColourDot } from '../ColourSwatches';
import { PersonDisc } from '../PersonDisc';
import { DropGap } from '../PlanBoardCells';
import { PlanCardRun } from '../PlanCardRun';
import type { PlanPalette } from '../plan-palette';
import { PLAN_HEADING_STYLE } from '@/lib/plan-font';
import { PlanBoardRow, type RowsBase } from './PlanBoardRow';
import type { RowSection } from './rows-sections';

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

// A right-click on a column section's head opens its settings, as one on a column's background does.
const columnBackgroundMenuFor = (open: () => void) => (e: React.MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
  open();
};

// One section's rows: memoised on its rows and the shared base (as PlanBoardCellCards is), so a drop gap moving in
// one section, or a row picked up, draws that section alone.
export const PlanBoardRowList = memo(function PlanBoardRowList({
  rows,
  base,
  busy,
  gapBefore,
  gapHeight,
}: {
  rows: readonly Item[];
  base: RowsBase;
  busy: boolean;
  gapBefore: string | null;
  gapHeight: number | undefined;
}) {
  const draw = (run: readonly Item[]) =>
    run.map((item) => (
      <PlanBoardRow
        key={item.id}
        item={item}
        base={base}
        placeholderBefore={gapBefore === item.id ? gapHeight : undefined}
      />
    ));
  // A busy board builds only the runs near the view (card-runs.ts, PlanCardRun), rows as cards.
  return busy
    ? cardRuns(rows).map((run) => (
        <PlanCardRun
          key={run[0]!.id}
          ids={run.map((c) => c.id).join(' ')}
          count={run.length}
          simplified={false}
          gapless
        >
          {draw(run)}
        </PlanCardRun>
      ))
    : draw(rows);
});

export function RowsSection({
  section,
  open,
  onToggle,
  palette,
  colour,
  base,
  busy,
  held,
  loading,
  onSettings,
  children,
}: {
  section: RowSection;
  open: boolean;
  onToggle: () => void;
  // The section's tint (its column's tone on a multi-colour theme).
  palette: PlanPalette;
  // A column section's colour square when the column has none of its own: its theme tone.
  colour: string | undefined;
  base: RowsBase;
  busy: boolean;
  // A drop gap here: before which row (null at the end), this tall, refused with why.
  held: { beforeId: string | null; height: number; itemId: string; refused?: string } | null;
  loading: boolean;
  // Opens its column's settings (a section by column, for someone who may set the board up); absent, no cog.
  onSettings?: (() => void) | undefined;
  // Its foot: Add Card, the title box, the filter's hint.
  children?: ReactNode;
}) {
  const { name, count, limit, overLimit } = section;
  const listName = `${name}, ${count} ${count === 1 ? 'item' : 'items'}`;
  return (
    <div
      data-plan-status={section.status}
      data-plan-lane={section.laneKey}
      data-plan-section={section.key}
      className="flex flex-col pt-3 first:pt-1"
    >
      <div
        className="relative"
        {...(section.columnId ? { 'data-section-column': section.columnId } : {})}
        onContextMenu={onSettings ? columnBackgroundMenuFor(onSettings) : undefined}
      >
        <button
          type="button"
          aria-expanded={open}
          className={`flex min-h-11 w-full cursor-pointer ${onSettings ? 'pr-12' : ''} items-center gap-2.5 rounded-[min(var(--plan-col-r,8px),9px)] px-2.5 text-left outline-none transition-[filter] hover:brightness-[0.97] focus-visible:ring-2 active:brightness-[0.94] motion-reduce:transition-none dark:hover:brightness-110 dark:active:brightness-125`}
          style={
            {
              backgroundColor: palette.column,
              color: palette.text,
              '--tw-ring-color': palette.focus,
            } as React.CSSProperties
          }
          onPointerDown={stop}
          onClick={onToggle}
        >
          <ChevronDownIcon
            size={16}
            aria-hidden
            className={`shrink-0 transition-transform duration-short motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}
            style={{ color: palette.muted }}
          />
          {section.person ? (
            <PersonDisc person={section.person} />
          ) : section.columnId ? (
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: section.colour ?? colour ?? palette.muted }}
            />
          ) : section.colour ? (
            <ColourDot colour={section.colour} />
          ) : null}
          <span
            className="min-w-0 truncate text-[length:calc(13.5px*var(--plan-text-scale,1))]"
            style={{ ...PLAN_HEADING_STYLE, fontWeight: 600 }}
          >
            {name}
          </span>
          <span
            className="shrink-0 text-[length:calc(13px*var(--plan-text-scale,1))] font-medium tabular-nums"
            style={{ color: overLimit ? palette.warning : palette.muted }}
          >
            {limit ? `${count} / ${limit}` : count}
          </span>
        </button>
        {onSettings ? (
          // The column's settings (board-layouts.md "Column settings in Rows"), as a column head's cog opens them.
          <button
            type="button"
            data-section-cog=""
            aria-label={`Open ${name} settings`}
            className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md outline-none transition-colors hover:bg-black/[0.06] focus-visible:ring-2 active:bg-black/10 motion-reduce:transition-none pointer-coarse:size-11 dark:hover:bg-white/10 dark:active:bg-white/15"
            style={{ color: palette.muted, ['--tw-ring-color' as string]: palette.focus }}
            onPointerDown={stop}
            onClick={onSettings}
          >
            <SettingsIcon size={15} />
          </button>
        ) : null}
      </div>
      {open ? (
        <div role="list" aria-label={listName} className="flex min-h-3 flex-col">
          {loading
            ? [0, 1, 2].map((k) => (
                <div
                  key={k}
                  aria-hidden
                  className="mx-2.5 my-2 h-7 animate-pulse rounded-md motion-reduce:animate-none"
                  style={{ backgroundColor: palette.column, opacity: 0.7 }}
                />
              ))
            : null}
          <PlanBoardRowList
            rows={section.items}
            base={base}
            busy={busy}
            gapBefore={held && held.beforeId !== held.itemId ? held.beforeId : null}
            gapHeight={held?.height}
          />
          {held && held.beforeId === null ? (
            <div className="py-1">
              <DropGap height={held.height} palette={palette} refused={held.refused} />
            </div>
          ) : null}
        </div>
      ) : held ? (
        <div className="pt-1">
          <DropGap height={held.height} palette={palette} refused={held.refused} />
        </div>
      ) : null}
      {open ? children : null}
    </div>
  );
}
