'use client';

// Preview's stepper (docs/specs/007-editor/bulk-create.md "3. Preview"): the row drawn on the template, and the buttons
// either side of it, disabled at the ends. The view and a phone's peek bar share it.
import { NextRowIcon, PrevRowIcon } from './bulk-icons';

const STEP =
  'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:cursor-default disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:text-brand-200 pointer-coarse:h-11 pointer-coarse:w-11';

export function BulkPreviewStepper({
  row,
  rows,
  onRow,
}: {
  // Zero-based.
  row: number;
  rows: number;
  onRow: (row: number) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <button
        type="button"
        aria-label="Previous row"
        disabled={row === 0}
        onClick={() => onRow(row - 1)}
        className={STEP}
      >
        <PrevRowIcon />
      </button>
      <span className="min-w-0 flex-1 text-center text-sm text-slate-700 tabular-nums dark:text-slate-200">
        Row {row + 1} of {rows}
      </span>
      <button
        type="button"
        aria-label="Next row"
        disabled={row >= rows - 1}
        onClick={() => onRow(row + 1)}
        className={STEP}
      >
        <NextRowIcon />
      </button>
    </div>
  );
}
