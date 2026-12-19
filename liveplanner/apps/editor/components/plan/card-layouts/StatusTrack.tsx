'use client';

// The status track (docs/specs/026-plan/plan-board.md "The card layouts", card-conditions.md "The status track"): the
// type's statuses in a row of equal boxes, the card's own filled, a tick only on those its history shows it has been
// in (never by position: a board need not pass through every state), the rest plain. A state whose Entry Rules the card
// misses is marked unavailable, with the rule on hover and to a screen reader, and refused. A step moves the card for
// whoever may edit it (no toast: the canvas's Undo takes it back, Work Tracker 1870); a Viewer reads it. How long the card has been in
// its state is on the current box's hover and its spoken name, never in the box. Below 640 px it folds to one bar of
// equal segments, "Step 3 of 5" and Move to {next}. Opened from an Inbox status move (inbox-focus.tsx), the box the card
// moved to is ringed and the one it left dashed, with who moved it and when under the track.
import { useState } from 'react';
import {
  itemStatusSince,
  type Item,
  type ItemFieldValue,
  type ItemTypeDef,
  itemStatus,
} from '@liveplanner/items';
import { CheckIcon, Tooltip, lucideGlyph, relativeSince } from '@liveplanner/ui';
import { lucideLock } from '@liveworkspace/icons/lucide';
import { haptic } from '@liveworkspace/workbench/lib/haptics';
import { useCardHistory } from '@/hooks/plan/useCardHistory';
import { useToast } from '@/hooks/ui/useToast';
import { track } from '@/lib/telemetry';
import { blockedNeeds, statusOptionsOf } from '../status-options';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { InboxTag, useInboxFocus } from '../inbox-focus';
import {
  daysBetween,
  nextStep,
  statusTrack,
  visitedStatuses,
  type TrackStep,
} from './card-layout-data';

const LockGlyph = lucideGlyph(lucideLock, 12);

// "for 4 days", "since today": how long the card has been in its state, said on the current box.
export function timeInState(days: number): string {
  if (days <= 0) return 'since today';
  return days === 1 ? 'for 1 day' : `for ${days} days`;
}

// What a step says to a screen reader, and on hover: its name, where the card stands with it, and what a tap does.
export function stepLabel(s: TrackStep, canEdit: boolean, time: string): string {
  if (s.state === 'current') return `${s.name}, current status, ${time}`;
  if (s.blocked) return `${s.name}, unavailable: needs ${blockedNeeds(s.blocked)}`;
  const been = s.state === 'visited' ? 'visited' : 'not visited';
  return `${s.name}, ${been}${canEdit && !s.excluded ? ', move here' : ''}`;
}

// The states this screen saw the card leave, so a move ticks at once, before its history is read again. Kept as the
// card's status changes, during render (no effect: the next paint already has the tick).
function useLeftStates(itemId: string, current: string): readonly string[] {
  const [seen, setSeen] = useState({ id: itemId, last: current, left: [] as string[] });
  if (seen.id !== itemId) setSeen({ id: itemId, last: current, left: [] });
  else if (seen.last !== current)
    setSeen({ id: itemId, last: current, left: seen.last ? [...seen.left, seen.last] : seen.left });
  return seen.id === itemId ? seen.left : [];
}

export function StatusTrack({
  item,
  type,
  statuses,
  canEdit,
  onSave,
  now,
  compact,
  end,
}: {
  item: Item;
  type: ItemTypeDef;
  statuses: readonly { status: string; name: string }[];
  canEdit: boolean;
  onSave: (field: string, value: ItemFieldValue | undefined) => void | Promise<boolean>;
  now: number;
  // A phone's folded track.
  compact: boolean;
  // What sits at the row's end (the Blocked chip).
  end?: React.ReactNode;
}) {
  const toast = useToast();
  const current = itemStatus(item) ?? '';
  // The card's history, as its other parts read it (one request between them, item-history.ts): the states it has
  // been in, read before grouping.
  const scope = useCardThreadsContext()?.threads.scope ?? null;
  const options = statusOptionsOf(type, statuses, current, item.fields);
  const history = useCardHistory({
    scope,
    itemId: item.id,
    rev: item.rev,
    enabled: !!scope && options.length > 0,
  });
  const left = useLeftStates(item.id, current);
  const inboxFocus = useInboxFocus();
  const visited = visitedStatuses(history.visited, current, left);
  const steps = statusTrack(options, current, visited);
  if (steps.length === 0) return null;
  const time = timeInState(daysBetween(itemStatusSince(item), now));
  const at = steps.findIndex((s) => s.state === 'current');
  const moved = movedMark(
    inboxFocus,
    steps,
    now,
    (st) => statuses.find((x) => x.status === st)?.name,
  );
  const move = (to: TrackStep) => {
    if (!canEdit || to.state === 'current' || to.excluded) return;
    // Its Entry Rules unmet: refused, saying which (the api's one check refuses it too).
    if (to.blocked) {
      toast.error(to.blocked);
      track('Plan', 'Refused', 'StatusFromHeader');
      return;
    }
    void onSave('status', to.status);
    haptic('snap');
    track('Plan', 'Changed', 'StatusFromHeader');
  };

  if (compact) {
    const next = nextStep(steps);
    return (
      <div
        data-status-track="compact"
        data-inbox-focus={moved ? 'status' : undefined}
        className="flex flex-col gap-1.5 px-4 pb-2 pt-1"
      >
        {moved ? <MovedLine text={moved.text} /> : null}
        <div aria-hidden className="flex gap-1">
          {steps.map((s) => (
            <span
              key={s.status}
              className={`h-1.5 flex-1 basis-0 rounded-full ${
                s.state === 'current'
                  ? 'bg-brand-600 dark:bg-brand-400'
                  : s.state === 'visited'
                    ? 'bg-brand-300 dark:bg-brand-500/60'
                    : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-2 text-[12px]">
          <span className="min-w-0 truncate text-slate-600 dark:text-slate-300">
            {at >= 0 ? (
              <>
                Step {at + 1} of {steps.length}
                <span className="sr-only">
                  , {steps[at]!.name}, current status, {time}
                </span>
              </>
            ) : (
              'Not on a board'
            )}
          </span>
          <span className="flex-1" />
          {end}
          {canEdit && next ? (
            <button
              type="button"
              aria-disabled={next.blocked ? true : undefined}
              aria-label={
                next.blocked
                  ? `Move to ${next.name}, unavailable: needs ${blockedNeeds(next.blocked)}`
                  : undefined
              }
              onClick={() => move(next)}
              className={`touch-target relative flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1 active:scale-[0.97] motion-reduce:active:scale-100 dark:focus-visible:ring-offset-slate-900 ${
                next.blocked
                  ? 'border border-dashed border-slate-300 bg-white text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400'
                  : 'bg-brand-700 text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500'
              }`}
            >
              {next.blocked ? <LockGlyph /> : null}
              <span className="text-optical-line">Move to {next.name}</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const row = (
    <div data-status-track="" className="flex min-w-0 items-center gap-3 px-4 pb-3 pt-1 sm:px-6">
      <ol
        aria-label="Status"
        // Room for the Inbox's ring around a box, which the row's scroll would otherwise clip.
        className={`flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto ${moved ? 'p-1' : ''}`}
      >
        {steps.map((s, i) => {
          const label = stepLabel(s, canEdit, time);
          const look =
            s.state === 'current'
              ? 'bg-brand-700 text-white shadow-sm ring-2 ring-inset ring-brand-900/20 dark:bg-brand-600 dark:ring-white/15'
              : s.blocked
                ? 'border border-dashed border-slate-300 bg-white text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400'
                : s.state === 'visited'
                  ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
          const shape = `${i === 0 ? 'rounded-l-lg' : ''} ${i === steps.length - 1 ? 'rounded-r-lg' : ''}`;
          // The Inbox's status move: the box it went to ringed, the one it left dashed.
          const mark =
            moved?.to === s.status
              ? 'relative z-10 ring-2 ring-amber-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
              : moved?.from === s.status
                ? 'outline-dashed outline-2 -outline-offset-2 outline-amber-500/80 dark:outline-amber-400/80'
                : '';
          const body = (
            <>
              {s.state === 'current' ? (
                <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
              ) : s.blocked ? (
                <LockGlyph />
              ) : s.state === 'visited' ? (
                <CheckIcon size={12} aria-hidden />
              ) : null}
              <span className="min-w-0 truncate">{s.name}</span>
            </>
          );
          const base = `flex h-8 w-full min-w-0 items-center justify-center gap-1 px-2.5 text-[12px] font-semibold ${shape} ${look} ${mark}`;
          // Every box the same width, whatever its name (Work Tracker 1848); the row scrolls when they don't fit.
          return (
            <li key={s.status} className="flex min-w-[6.5rem] flex-1 basis-0">
              {canEdit && s.state !== 'current' && !s.excluded ? (
                // Its name in full on hover where the box cuts it; an unavailable one's need always.
                <Tooltip label={s.blocked ? label : s.name}>
                  <button
                    type="button"
                    aria-label={label}
                    aria-disabled={s.blocked ? true : undefined}
                    onClick={() => move(s)}
                    className={`${base} transition focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                      s.blocked
                        ? 'cursor-not-allowed'
                        : 'cursor-pointer hover:brightness-95 active:scale-[0.98] motion-reduce:active:scale-100 dark:hover:brightness-125'
                    }`}
                  >
                    {body}
                  </button>
                </Tooltip>
              ) : (
                // The current box's time, and a read-only box's state, on hover.
                <Tooltip label={label}>
                  <span aria-current={s.state === 'current' ? 'step' : undefined} className={base}>
                    <span className="sr-only">{label}</span>
                    <span aria-hidden className="contents">
                      {body}
                    </span>
                  </span>
                </Tooltip>
              )}
            </li>
          );
        })}
      </ol>
      {end}
    </div>
  );
  return moved ? (
    <InboxMoved text={moved.text} className="-mt-1.5 px-4 pb-3 sm:px-6">
      {row}
    </InboxMoved>
  ) : (
    row
  );
}

// The Inbox's status move as a card's layout draws it (the status track, Card Story's time bar, Bento Hero's status):
// the state it went to and the one it left, by id or by name where the move names a status by its name, and the line
// under them. Null without one, or when the layout shows neither. The line names the state it left as the plan does
// (`nameOf`), never by an id.
export function movedMark(
  focus: ReturnType<typeof useInboxFocus>,
  steps: readonly { status: string; name: string }[],
  now: number,
  nameOf?: (status: string) => string | undefined,
): { to: string | null; from: string | null; text: string } | null {
  if (focus?.kind !== 'status') return null;
  const find = (s: string | null) =>
    s === null ? null : (steps.find((t) => t.status === s || t.name === s) ?? null);
  const to = find(focus.to);
  const from = find(focus.from);
  if (!to && !from) return null;
  const who = focus.by ?? 'Someone';
  const left = from?.name ?? (focus.from ? nameOf?.(focus.from) : undefined);
  const ago = relativeSince(focus.at, now);
  return {
    to: to?.status ?? null,
    from: from?.status ?? null,
    text: `${who} moved it here${left ? ` from ${left}` : ''}${ago ? ` · ${ago}` : ''}`,
  };
}

/** A layout's status, marked as the Inbox's move: the part that shows it, then the line under it. */
export function InboxMoved({
  text,
  className = '',
  children,
}: {
  text: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div data-inbox-focus="status" className="flex min-w-0 flex-col">
      {children}
      <div className={className}>
        <MovedLine text={text} />
      </div>
    </div>
  );
}

function MovedLine({ text }: { text: string }) {
  return (
    <p className="flex min-w-0">
      <InboxTag>
        <span className="min-w-0 truncate">{text}</span>
      </InboxTag>
    </p>
  );
}
