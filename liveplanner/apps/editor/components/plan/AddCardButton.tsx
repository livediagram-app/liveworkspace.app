'use client';

// A cell's Add Card (docs/specs/026-plan/plan-board.md "Add a card"): a quiet button at the foot of the column that
// opens the cell's title box (CardEntryBox) in its place, through the board's `adding` state; the board's N key and a
// card type chip open the same box. On a slot board (`compact`) it is a column head's + instead
// (docs/specs/026-plan/plan-tabs.md "A board in a slot is simplified"), the box opening at the foot of the column's cell.
import { PlusIcon } from '@liveplanner/ui';
import type { PlanPalette } from './plan-palette';

export function AddCardButton({
  palette,
  label = 'Add Card',
  open = false,
  onStart,
  compact = false,
}: {
  palette: PlanPalette;
  label?: string;
  // Its title box is open (a compact + stays in the head while it is).
  open?: boolean;
  onStart: () => void;
  // A slot board's column head (SlotColumnHeader): a 24 px + named by `label`, with no words.
  compact?: boolean;
}) {
  const press = (e: React.MouseEvent) => {
    e.stopPropagation();
    onStart();
  };
  const stop = (e: React.PointerEvent) => e.stopPropagation();
  return compact ? (
    <button
      type="button"
      data-add-card-trigger
      aria-label={label}
      aria-expanded={open}
      // touch-target: a 44px box to tap on a touch screen around the 24px glyph (touch-targets.md).
      className={`touch-target relative -mr-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition hover:bg-black/5 focus-visible:outline-2 dark:hover:bg-white/10 ${
        open ? 'bg-black/5 dark:bg-white/10' : ''
      }`}
      style={{ color: palette.muted, outlineColor: palette.focus }}
      onPointerDown={stop}
      onClick={press}
    >
      <PlusIcon size={14} />
    </button>
  ) : (
    <button
      type="button"
      data-add-card-trigger
      aria-expanded={open}
      // A 44px-tall row to tap on a touch screen (touch-targets.md).
      className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[length:calc(12px*var(--plan-text-scale,1))] font-medium transition pointer-coarse:min-h-11 enabled:cursor-pointer hover:bg-black/5 focus-visible:outline-2"
      style={{ color: palette.muted, outlineColor: palette.focus }}
      onPointerDown={stop}
      onClick={press}
    >
      <PlusIcon />
      {label}
    </button>
  );
}
