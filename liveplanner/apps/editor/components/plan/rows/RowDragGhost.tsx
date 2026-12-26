'use client';

// The row under the pointer while it is carried (docs/specs/026-plan/board-layouts.md "Moving rows"): a row-shaped
// copy with its title and number, over everything (portalled to the body), moved by `translate` so following the
// pointer lays nothing out, as PlanDragGhost is.
import { createPortal } from 'react-dom';
import { CountBadge } from '@liveplanner/ui';
import { itemTitle, type Item } from '@liveplanner/items';
import { usePlanDragPointer, type PlanDragPointerStore } from '@/hooks/plan/usePlanCardDrag';
import { planTextScaleVars } from '@/lib/plan-font';
import { usePlan } from '../PlanContext';
import { usePlanTextScale } from '../PlanTextScaleContext';
import { cardRefIn } from '../card-ref';
import type { PlanPalette } from '../plan-palette';

export function RowDragGhost({
  drag,
  pointer,
  item,
  palette,
  faceDown = false,
  count = 1,
}: {
  drag: {
    clientX: number;
    clientY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
  };
  pointer: PlanDragPointerStore;
  item: Item;
  palette: PlanPalette;
  // Hide Writing: the row it carries is face-down to this person, so its copy is too.
  faceDown?: boolean;
  count?: number;
}) {
  const at = usePlanDragPointer(pointer) ?? drag;
  const textScale = usePlanTextScale();
  const types = usePlan()?.types;
  const ref = item.key > 0 ? cardRefIn(types)(item) : null;
  return createPortal(
    <div
      className="pointer-events-none fixed left-0 top-0 z-[1000] flex items-center gap-3 rounded-lg border px-3 opacity-95 shadow-xl"
      style={{
        translate: `${at.clientX - drag.offsetX}px ${at.clientY - drag.offsetY}px`,
        width: drag.width,
        height: drag.height,
        backgroundColor: palette.card,
        borderColor: palette.border,
        color: palette.text,
        ...planTextScaleVars(textScale),
      }}
    >
      {ref ? (
        <span
          className="shrink-0 text-[length:calc(12.5px*var(--plan-text-scale,1))] font-semibold tabular-nums"
          style={{ color: palette.muted }}
        >
          {ref}
        </span>
      ) : null}
      <span className="min-w-0 truncate text-[length:calc(13.5px*var(--plan-text-scale,1))] font-medium">
        {faceDown ? 'Hidden card' : itemTitle(item) || 'Untitled'}
      </span>
      {count > 1 ? (
        <CountBadge
          count={count}
          size="md"
          background={palette.focus}
          color={palette.surface}
          className="absolute -right-2 -top-2 shadow"
        />
      ) : null}
    </div>,
    document.body,
  );
}
