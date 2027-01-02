'use client';

// The cells only a space's Trash and Archive have in Details View (one-explorer.md "Card View and Details View"): when an
// item went there, a meter of the time it has left in the Trash, and its way back in the last column: Restore and
// Delete Forever, or Bring Back.

import { canBringBackItem } from '@liveworkspace/api-schema/archive-rules';
import { Button, HoverCard, Tooltip } from '@liveworkspace/ui';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import { useState } from 'react';
import type { ShownItem } from '../../data/overlay';
import { RestoreIcon, TrashIcon } from '../../ui/icons';
import { useExplorer } from '../context';
import { deletesIn } from '../file-marks';
import { daysLeft, leavingSoon, staySpan, trashedOnLabel } from '../trash-days';
import type { DetailsShelf } from './details-columns';
import { NoValue } from './details-cells';
import { formatDateTime } from './details-format';

/** When it went there ("3 Oct"), the exact time on hover; an empty item the clean-up tidied away says so. */
export function ShelfDateCell({ item, shelf }: { item: ShownItem; shelf: DetailsShelf }) {
  const at = shelf === 'trash' ? item.trashedAt : item.archivedAt;
  if (!at) return <NoValue label="Not known" />;
  const tidied = shelf === 'trash' && item.trashReason === 'empty';
  return (
    <HoverCard
      title={formatDateTime(at)}
      description={shelf === 'trash' ? trashedOnLabel(item) : undefined}
    >
      <time
        dateTime={new Date(at).toISOString()}
        className="truncate whitespace-nowrap text-xs text-slate-600 dark:text-slate-300"
      >
        {DAY_MONTH.format(at)}
        {tidied ? ', was empty' : ''}
      </time>
    </HoverCard>
  );
}

/** The days an item has left, as a short bar and its words: slate while it has time, amber in the last part of its stay
 *  (soonWindow: the last 2 of Free's 7 days, the last 7 of Pro's 30). */
export function TimeLeftCell({ item }: { item: ShownItem }) {
  const [now] = useState(() => Date.now());
  const trashedAt = item.trashedAt ?? now;
  const days = daysLeft(trashedAt, now, item.purgeAt);
  const soon = leavingSoon(item, now);
  // Filled against the stay this item was given (7 days on Free, 30 on Pro), so a full week reads as full.
  const fill = Math.max(4, Math.round((days / staySpan(item, now)) * 100));
  return (
    <span
      data-days-left={days}
      data-days-soon={soon ? '' : undefined}
      className={`inline-flex min-w-0 items-center gap-2 text-xs font-medium leading-4 tabular-nums ${
        soon ? 'text-amber-800 dark:text-amber-200' : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <span
        aria-hidden
        className="relative hidden h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-slate-200 @xl:block dark:bg-slate-700"
      >
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${soon ? 'bg-amber-500' : 'bg-slate-400 dark:bg-slate-500'}`}
          style={{ width: `${fill}%` }}
        />
      </span>
      {deletesIn(item, now)}
    </span>
  );
}

// Under 36rem the button is its icon alone, named in full by its label.
const BACK_BUTTON = 'shrink-0 whitespace-nowrap max-@xl:px-2';
const WIDE_LABEL = 'hidden @xl:inline';

/** Restore and Delete Forever (which asks first), or Bring Back for whoever may. */
export function ShelfActions({ item, shelf }: { item: ShownItem; shelf: DetailsShelf }) {
  const { actions, openDialog } = useExplorer();
  const name = item.title || 'Untitled';
  if (shelf === 'archive')
    return canBringBackItem(item) ? (
      <Button
        variant="secondary"
        size="xs"
        aria-label={`Bring Back ${name}`}
        className={BACK_BUTTON}
        onClick={() => void actions.bringBack(item)}
      >
        <RestoreIcon />
        <span className={WIDE_LABEL}>Bring Back</span>
      </Button>
    ) : null;
  return (
    <>
      <Button
        variant="secondary"
        size="xs"
        aria-label={`Restore ${name}`}
        className={BACK_BUTTON}
        onClick={() => void actions.restore(item)}
      >
        <RestoreIcon />
        <span className={WIDE_LABEL}>Restore</span>
      </Button>
      <Tooltip label={`Delete Forever: ${name}`}>
        <button
          type="button"
          aria-label={`Delete Forever: ${name}`}
          onClick={() => openDialog({ kind: 'purge-item', item })}
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
        >
          <TrashIcon />
        </button>
      </Tooltip>
    </>
  );
}
