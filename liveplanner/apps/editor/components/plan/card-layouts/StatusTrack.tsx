'use client';

// The status track (docs/specs/026-plan/plan-board.md "The card layouts"): the type's statuses in a row, those the
// card has passed ticked, its own lit with how long it has been there, the rest ahead. A step moves the card for
// whoever may edit it (with an Undo, as the header pill's move has); a Viewer reads it. Below 640 px it folds to one
// bar of segments, "Step 3 of 5" and Move to {next}.
import {
  STATUS_SINCE_FIELD,
  itemStatusSince,
  type Item,
  type ItemFieldValue,
  type ItemPatch,
  type ItemTypeDef,
  itemStatus,
} from '@liveplanner/items';
import { CheckIcon } from '@liveplanner/ui';
import { haptic } from '@liveworkspace/workbench/lib/haptics';
import { useToast } from '@/hooks/ui/useToast';
import { track } from '@/lib/telemetry';
import { statusOptionsOf } from '../status-options';
import { daysBetween, daysText, nextStep, statusTrack, type TrackStep } from './card-layout-data';

export function StatusTrack({
  item,
  type,
  statuses,
  canEdit,
  onSave,
  onPatch,
  now,
  compact,
  end,
}: {
  item: Item;
  type: ItemTypeDef;
  statuses: readonly { status: string; name: string }[];
  canEdit: boolean;
  onSave: (field: string, value: ItemFieldValue | undefined) => void | Promise<boolean>;
  // One write of several fields, so an Undo puts the status back with when the card entered it (items.md "Undo").
  onPatch?: (patch: ItemPatch) => void;
  now: number;
  // A phone's folded track.
  compact: boolean;
  // What sits at the row's end (the Blocked chip).
  end?: React.ReactNode;
}) {
  const toast = useToast();
  const current = itemStatus(item) ?? '';
  const steps = statusTrack(statusOptionsOf(type, statuses, current), current);
  if (steps.length === 0) return null;
  const days = daysText(daysBetween(itemStatusSince(item), now));
  const at = steps.findIndex((s) => s.state === 'current');
  const move = (to: TrackStep) => {
    if (!canEdit || to.state === 'current' || to.excluded) return;
    const back = current || undefined;
    const since = itemStatusSince(item);
    void onSave('status', to.status);
    haptic('snap');
    track('Plan', 'Changed', 'StatusFromHeader');
    const key = `status-moved:${item.id}`;
    toast.action({
      key,
      message: `Moved to ${to.name}`,
      actions: [
        {
          label: 'Undo',
          ariaLabel: `Undo moving to ${to.name}`,
          onSelect: () => {
            // The old status and its stamp together: the step reads its old day count again, not Today.
            if (onPatch)
              onPatch(
                back
                  ? { set: { status: back, [STATUS_SINCE_FIELD]: since } }
                  : { set: { [STATUS_SINCE_FIELD]: since }, clear: ['status'] },
              );
            else void onSave('status', back);
            toast.dismissAction(key);
          },
        },
      ],
    });
  };

  if (compact) {
    const next = nextStep(steps);
    return (
      <div data-status-track="compact" className="flex flex-col gap-1.5 px-4 pb-2 pt-1">
        <div aria-hidden className="flex gap-1">
          {steps.map((s) => (
            <span
              key={s.status}
              className={`h-1.5 flex-1 rounded-full ${s.state === 'passed' ? 'bg-brand-300 dark:bg-brand-500/60' : s.state === 'current' ? 'bg-brand-600 dark:bg-brand-400' : 'bg-slate-200 dark:bg-slate-700'}`}
            />
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-2 text-[12px]">
          <span className="min-w-0 truncate text-slate-600 dark:text-slate-300">
            {at >= 0 ? (
              <>
                Step {at + 1} of {steps.length} ·{' '}
                <span className="font-medium text-slate-800 dark:text-slate-100">{days}</span>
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
              onClick={() => move(next)}
              className="touch-target relative shrink-0 cursor-pointer rounded-full bg-brand-700 px-3 py-1 text-[12px] font-semibold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1 active:scale-[0.97] motion-reduce:active:scale-100 dark:bg-brand-600 dark:hover:bg-brand-500 dark:focus-visible:ring-offset-slate-900"
            >
              <span className="text-optical-line">Move to {next.name}</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div data-status-track="" className="flex min-w-0 items-center gap-3 px-4 pb-3 pt-1 sm:px-6">
      <ol aria-label="Status" className="flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto">
        {steps.map((s, i) => {
          const label =
            s.state === 'current'
              ? `${s.name}, current, ${days}`
              : s.state === 'passed'
                ? `${s.name}, done${canEdit ? ', move back here' : ''}`
                : `${s.name}${canEdit && !s.excluded ? ', move here' : ''}`;
          const look =
            s.state === 'current'
              ? 'bg-brand-700 text-white shadow-sm dark:bg-brand-600'
              : s.state === 'passed'
                ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
          const shape = `${i === 0 ? 'rounded-l-lg' : ''} ${i === steps.length - 1 ? 'rounded-r-lg' : ''}`;
          const body = (
            <>
              {s.state === 'passed' ? <CheckIcon size={12} aria-hidden /> : null}
              <span className="min-w-0 truncate">{s.name}</span>
              {s.state === 'current' ? (
                <span className="shrink-0 font-normal opacity-90">· {days}</span>
              ) : null}
            </>
          );
          const base = `flex h-8 min-w-0 items-center justify-center gap-1 px-2.5 text-[12px] font-semibold ${shape} ${look}`;
          return (
            <li
              key={s.status}
              className={`flex min-w-[4.5rem] ${s.state === 'current' ? 'shrink-0 basis-auto' : 'flex-1'}`}
            >
              {canEdit && s.state !== 'current' && !s.excluded ? (
                <button
                  type="button"
                  aria-label={label}
                  onClick={() => move(s)}
                  className={`${base} w-full cursor-pointer transition hover:brightness-95 focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:scale-[0.98] motion-reduce:active:scale-100 dark:hover:brightness-125`}
                >
                  {body}
                </button>
              ) : (
                <span
                  aria-current={s.state === 'current' ? 'step' : undefined}
                  className={`${base} w-full`}
                >
                  <span className="sr-only">{label}</span>
                  <span aria-hidden className="contents">
                    {body}
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {end}
    </div>
  );
}
