'use client';

// A column's count (docs/specs/026-plan/plan-board.md "What the board shows"): the count, or against a work limit
// "3 / 4", warning-coloured over it. Never a bare ratio (Work Tracker 1644): against a limit it is spoken "3 of 4 max"
// and its hover card (a long press on touch) says so and what a work limit is. A column head's and a slot column's.
import type { ProjectedColumn } from '@liveplanner/items';
import { plural } from '@liveplanner/project';
import { CountBadge, HoverCard } from '@liveplanner/ui';
import type { PlanPalette } from './plan-palette';
import { LIMIT_HINT, limitWords } from './widgets/widget-hints';

export function ColumnCountBadge({
  col,
  palette,
  size,
}: {
  col: Pick<ProjectedColumn, 'count' | 'overLimit'> & {
    column: Pick<ProjectedColumn['column'], 'wipLimit'>;
  };
  palette: PlanPalette;
  size?: 'md';
}) {
  const limit = col.column.wipLimit;
  if (!limit)
    return (
      <span className="flex shrink-0">
        <CountBadge
          {...(size ? { size } : {})}
          background={palette.surface}
          color={palette.muted}
          label={plural(col.count, 'item')}
        >
          {col.count}
        </CountBadge>
      </span>
    );
  const words = limitWords(col.count, limit);
  return (
    <HoverCard title={words} description={LIMIT_HINT} pressWithText className="shrink-0">
      {/* A plain span for the hover card to describe: the badge takes no aria-describedby of its own. */}
      <span className="flex">
        <CountBadge
          {...(size ? { size } : {})}
          background={col.overLimit ? palette.warningBg : palette.surface}
          color={col.overLimit ? palette.warning : palette.muted}
          label={words}
        >
          {`${col.count} / ${limit}`}
        </CountBadge>
      </span>
    </HoverCard>
  );
}
