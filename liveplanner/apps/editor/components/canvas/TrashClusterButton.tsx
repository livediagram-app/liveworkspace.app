'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isTrashed } from '@liveplanner/items';
import { CountBadge, TrashIcon } from '@liveplanner/ui';
import { usePlan } from '@/components/plan/PlanContext';
import { ClusterPopoverSegment } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';

// The Trash in Plan mode's bottom-right strip (docs/specs/026-plan/items.md "Trash"): its first, left-hand
// button, before Find a Card and Card Types, with a count of the cards in it. While a card is dragged it is
// replaced by a drop target beside the strip ("Drop to Trash", dashed), filling with the brand colour, its lid
// tipped, while the card is over it (never red: a trash looks like any other target); a card let go there is trashed. Pressed, it opens the Trash. Motion stops with reduced
// motion; the colours still change. Not on a phone (the strip there has no room for it).

// Whether a card is being dragged (the drop target shows in place of the button).
export function usePlanCardDragging(): boolean {
  return !!usePlan()?.draggingItemId;
}

// Whether any card is in the Trash: the strip's Trash button shows only then (items.md "Trash").
export function useTrashHoldsCards(): boolean {
  const plan = usePlan();
  for (const it of plan?.items.values() ?? []) if (isTrashed(it)) return true;
  return false;
}

// How many cards the Trash holds: its count, on its button and its icon in Tools.
export function useTrashCount(): number {
  const plan = usePlan();
  let count = 0;
  for (const it of plan?.items.values() ?? []) if (isTrashed(it)) count += 1;
  return count;
}

// Emptied, or its last card restored, an open Trash panel closes with its button, and focus moves to Card Types
// beside it unless it already sits on something that stays.
export function useCloseEmptiedTrash(open: boolean, close: () => void) {
  const holds = useTrashHoldsCards();
  const stranded = open && !holds;
  useEffect(() => {
    if (!stranded) return;
    close();
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body && active.isConnected) return;
      const slot = document.querySelector<HTMLElement>('[data-tour-id="card-types"]');
      (slot?.matches('button') ? slot : slot?.querySelector('button'))?.focus();
    });
  }, [stranded, close]);
}

// The pinned Trash's button, mounted: while a card is dragged it is the drop target itself, so the cluster draws no
// second, standalone one (footer-tools-menu.md "The corner's buttons are tools"; items.md "Trash"; Work Tracker 1845).
let segmentsShown = 0;
const segmentListeners = new Set<() => void>();
const emitSegments = () => {
  for (const l of segmentListeners) l();
};
const subscribeSegments = (l: () => void) => {
  segmentListeners.add(l);
  return () => {
    segmentListeners.delete(l);
  };
};
/** Whether the Trash's own button is in the pinned bar: then it takes the drop, and no standalone target shows. */
export function useTrashSegmentShown(): boolean {
  return useSyncExternalStore(
    subscribeSegments,
    () => segmentsShown > 0,
    () => false,
  );
}
function useMarkTrashSegmentShown() {
  useEffect(() => {
    segmentsShown += 1;
    emitSegments();
    return () => {
      segmentsShown -= 1;
      emitSegments();
    };
  }, []);
}

// `segment`: the pinned Trash's own button turned into the target, in place in the pinned bar (as the Trash button
// opened out into it before it was a tool); else a target of its own beside the cluster, for an unpinned Trash.
export function TrashDropTarget({
  segment = false,
  divided = false,
}: { segment?: boolean; divided?: boolean } = {}) {
  const [over, setOver] = useState(false);
  const targetRef = useRef<HTMLSpanElement>(null);
  // Over it or not, from the pointer's place: a touch pointer stays captured by the card it pressed, so
  // the target never hears pointerenter or pointerleave. Captured moves still reach the window.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const r = targetRef.current?.getBoundingClientRect();
      setOver(
        !!r &&
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom,
      );
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  const look = segment
    ? `flex h-11 items-center gap-2 px-3.5 text-[13px] font-semibold outline-dashed outline-2 -outline-offset-4 transition-colors duration-200 motion-reduce:transition-none ${
        divided ? 'border-l border-slate-100 dark:border-slate-800' : ''
      } ${
        over
          ? 'bg-brand-700 text-white outline-brand-700 dark:bg-brand-600 dark:outline-brand-600'
          : 'bg-white text-slate-600 outline-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:outline-slate-600'
      }`
    : null;
  return (
    <span
      ref={targetRef}
      data-plan-trash
      role="status"
      aria-live="polite"
      className={
        look ??
        `pointer-events-auto flex h-12 items-center gap-2 rounded-xl border-2 px-4 text-[13px] font-semibold shadow-lg transition-all duration-200 ease-out animate-fade-in motion-reduce:transition-none ${
          over
            ? 'scale-105 border-brand-700 bg-brand-700 text-white shadow-brand-500/30 motion-reduce:scale-100 dark:border-brand-600 dark:bg-brand-600'
            : 'border-dashed border-slate-300 bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300'
        }`
      }
    >
      <span
        aria-hidden
        className={`flex transition-transform duration-200 motion-reduce:transition-none ${
          over ? '-rotate-12 scale-110' : ''
        }`}
      >
        <TrashIcon size={18} />
      </span>
      {over ? 'Let go to trash it' : 'Drop to Trash'}
    </span>
  );
}

// The strip's Trash button, with its count (ClusterPopoverSegment's badge).
export function TrashSegment(props: {
  popoverOpen: boolean;
  onTogglePopover: (button: HTMLElement) => void;
  divided?: boolean;
}) {
  const count = useTrashCount();
  const dragging = usePlanCardDragging();
  useMarkTrashSegmentShown();
  if (dragging) return <TrashDropTarget segment divided={!!props.divided} />;
  return (
    <span data-plan-trash className="flex">
      <ClusterPopoverSegment
        label={
          count ? `Open the Trash, ${count} ${count === 1 ? 'card' : 'cards'}` : 'Open the Trash'
        }
        hoverTitle="Trash"
        hoverDescription="Drag a card here to put it out of the way; open it to restore cards or delete them for good."
        icon={<TrashIcon size={18} />}
        name="Trash"
        badge={
          count > 0 ? (
            // Grey, not red: the Trash holds nothing urgent.
            <CountBadge size="sm" background="#64748b" color="#ffffff">
              {count}
            </CountBadge>
          ) : undefined
        }
        {...props}
      />
    </span>
  );
}
