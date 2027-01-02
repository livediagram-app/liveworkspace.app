'use client';

// The Trash on a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", Work
// Tracker 1687, design option 2): the next items to go, the soonest first, each with the Trash's own day meter and words
// (amber near its end, by the item's own purge date) and Restore in place, which is the Trash's own Restore (its toast,
// its rule: whoever may open the space's Trash may restore from it). A row opens the Trash; Delete Forever stays there.
// Under them, how long the Trash keeps things and when the next go, at the daily clean-up.

import { memo, useMemo, useRef } from 'react';
import { CompactEmptyState, Tooltip } from '@liveworkspace/ui';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import type { ShownItem } from '../../data/overlay';
import { FOCUS_RING } from '../../ui/classes';
import { RestoreIcon, TrashIcon } from '../../ui/icons';
import { rowKeys, useFocusAfterRemoval } from '../../ui/useFocusAfterRemoval';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import {
  daysLeft,
  daysLeftLabel,
  keptForLabel,
  leavingSoon,
  NEXT_CLEAN_UP,
  staySpan,
} from '../trash-days';
import { CardLink, DashLink } from './DashLink';
import { DashCard, DashUnread } from './DashCard';
import { RowsSkeleton } from './DashSkeleton';
import type { ShownDash } from './useSpaceDash';
import { ItemMark } from '../../files/FileSign';

export function TrashCard({
  trash,
  count,
  loading,
  failed,
  now,
  days,
  to,
  className,
}: {
  trash: ShownDash['trash'];
  /** How many the Trash holds now (the read's, moved by what this page just did); null while unknown. */
  count: number | null;
  loading: boolean;
  failed: boolean;
  now: number | null;
  /** How long this space's Trash keeps what is deleted now. */
  days: number;
  /** The space's Trash. */
  to: ExplorerView;
  className?: string;
}) {
  const { words } = useExplorer();
  const items = trash?.items ?? [];
  const shown = count ?? trash?.count.count ?? 0;
  const more = trash?.count.more && count === trash.count.count ? '+' : '';
  return (
    <DashCard
      id="trash"
      title="Trash"
      count={!loading && !failed && shown > 0 ? `${shown.toLocaleString()}${more}` : null}
      busy={loading}
      className={className}
      // An empty Trash has no tab to open (its Trash tab shows only while it holds something), so no link leads there.
      link={!trash || shown > 0 ? <CardLink view={to} label="Trash" /> : undefined}
    >
      {loading || (now === null && items.length > 0) ? (
        <RowsSkeleton rows={3} />
      ) : failed || !trash ? (
        <DashUnread>Couldn’t load the Trash.</DashUnread>
      ) : items.length === 0 ? (
        <CompactEmptyState
          icon={<TrashIcon />}
          title="Trash is empty"
          description={`Deleted ${words.lowerMany} wait here for ${days === 1 ? '1 day' : `${days} days`}, then they are removed for good.`}
        />
      ) : (
        <>
          <TrashRows items={items} now={now!} to={to} />
          {trash.nextAt !== null ? (
            <p className="m-0 mt-2.5 border-t border-slate-200 px-1.5 pt-2.5 text-xs leading-[17px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {`${keptForLabel(days)}. ${nextWords(trash.nextAt, now!)}`}
            </p>
          ) : null}
        </>
      )}
    </DashCard>
  );
}

/** The rows, focus going to the next one's Restore when the one it was on leaves (one-explorer.md "Focus when a row
 *  leaves"). */
function TrashRows({
  items,
  now,
  to,
}: {
  items: readonly ShownItem[];
  now: number;
  to: ExplorerView;
}) {
  const list = useRef<HTMLUListElement>(null);
  useFocusAfterRemoval(
    list,
    useMemo(() => rowKeys([], items), [items]),
  );
  return (
    <ul ref={list} className="m-0 flex list-none flex-col p-0">
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <TrashRow item={item} now={now} to={to} />
        </li>
      ))}
    </ul>
  );
}

/** "The next ones go on 12 Dec, at the daily clean-up." */
export function nextWords(nextAt: number, now: number): string {
  return nextAt <= now
    ? 'The next ones go at the next daily clean-up.'
    : `The next ones go on ${DAY_MONTH.format(nextAt)}, at the daily clean-up.`;
}

const TrashRow = memo(function TrashRow({
  item,
  now,
  to,
}: {
  item: ShownItem;
  now: number;
  to: ExplorerView;
}) {
  const { actions } = useExplorer();
  const name = item.title || 'Untitled';
  const trashedAt = item.trashedAt ?? now;
  const soon = leavingSoon(item, now);
  const left = daysLeft(trashedAt, now, item.purgeAt);
  // Filled against the stay this item was given (7 days on Free, 30 on Pro), as the Trash's meters are.
  const fill = Math.max(6, Math.round((left / staySpan(item, now)) * 100));
  const label = daysLeftLabel(trashedAt, now, item.purgeAt);
  // Its date has come: no days to draw, and the words need the meter's room.
  const due = label === NEXT_CLEAN_UP;
  return (
    <div
      data-space-dash-row=""
      data-trash-row={item.id}
      className="flex min-w-0 items-center gap-1"
    >
      <DashLink
        view={to}
        pick="Dashboard.Trash"
        label={`${name}, ${label}`}
        className="flex h-[52px] min-w-0 flex-1 items-center gap-3 rounded-[10px] px-1.5 transition duration-micro hover:bg-slate-50 motion-safe:active:scale-[0.99] dark:hover:bg-slate-700/50"
      >
        <span
          aria-hidden
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-200/80 dark:bg-slate-900/60 dark:ring-slate-700"
        >
          <ItemMark item={item} size={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="truncate text-[13.5px] font-medium leading-[18px] text-slate-900 dark:text-slate-100">
            {name}
          </span>
          <span
            data-days-left={left}
            data-days-soon={soon ? '' : undefined}
            className={`inline-flex items-center gap-2 text-xs tabular-nums ${
              soon ? 'text-amber-800 dark:text-amber-200' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {due ? null : (
              <span
                aria-hidden
                className="relative h-[5px] w-14 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              >
                <span
                  className={`absolute inset-y-0 left-0 rounded-full ${soon ? 'bg-amber-500' : 'bg-slate-400 dark:bg-slate-500'}`}
                  style={{ width: `${fill}%` }}
                />
              </span>
            )}
            <span className="line-clamp-2 min-w-0 leading-[14px]">{label}</span>
          </span>
        </span>
      </DashLink>
      <Tooltip label="Restore">
        <button
          type="button"
          aria-label={`Restore ${name}`}
          data-trash-restore=""
          onClick={() => void actions.restore(item)}
          className={`inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition duration-micro touch-target hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200 hover:active:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100 [&_svg]:size-4 ${FOCUS_RING}`}
        >
          <RestoreIcon />
        </button>
      </Tooltip>
    </div>
  );
});
