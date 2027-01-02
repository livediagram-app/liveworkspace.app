'use client';

// One space's Trash (one-explorer.md "The Trash", Work Tracker 1492, 1551 and 2193): the box saying how long things
// wait here, with Pro's offer in it on Free (TrashBox), then the loaded items as one card under how many there are, how
// many leave soon and Empty Trash, each row the item's picture, its name and when it was deleted, a meter of the days it
// has left (amber near its end), Restore, and Delete Forever. In Card view each is the file card, greyed, saying when it
// goes, with Restore, its menu holding Delete Forever (one-explorer.md "The file card: a dog-ear sheet"). The space is
// named by its page's own header, never again here. Empty, the box stays over an open bin. How long is the space's tier's
// (Work Tracker 1582): 7 days on Free, 30 on Pro. The list is the Trash view's own paged
// list, in the index's order (what goes soonest first, Work Tracker 2089), so nothing more is fetched. Offline's Trash lists what this browser keeps in the app's Trash.

import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { focusLost, rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import { firstControl, useFocusHandOver } from '../ui/useFocusHandOver';
import type { ShownItem } from '../data/overlay';
import { compareTrashDue } from '@liveworkspace/api-schema/trash';
import { Button, Tooltip } from '@liveworkspace/ui';
import { ConfirmDialog } from './lazy-dialogs';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import { CARD_GRID, MUTED, ROW_COLUMN_RULES, ROW_COLUMNS, ROW_COLUMNS_FRAME } from '../ui/classes';
import { RestoreIcon, TrashIcon } from '../ui/icons';
import { PAPER } from '../ui/picture-ground';
import { useExplorer } from './context';
import { EMPTY_QUIET_LINK, SkeletonRows } from './EmptyPane';
import { LocalRow, localTrashed } from './ThisBrowser';
import { useExtras } from './extras';
import { useHostExtras } from './host';
import { PaneHeader } from './PaneHeader';
import { quoted } from '../quoted';
import { deletesIn } from './file-marks';
import { FileCard } from './FileCard';
import { RowThumb } from './rows';
import { TrashBox, TrashEmpty } from './TrashBox';
import {
  daysLeft,
  daysLeftLabel,
  leavingSoon,
  staySpan,
  TRASH_DAYS,
  trashCountLabel,
  trashedOnLabel,
  trashKeepDays,
  trashSoonCount,
  trashSpace,
} from './trash-days';
import { useTrashTier } from './trash-tier';
import { ItemMark } from '../files/FileSign';

/** The list's own header: how many it holds, how many leave soon, and what there is to do with them all. */
function TrashListHeader({
  id,
  count,
  more = false,
  soon,
  action,
}: {
  id: string;
  count: number;
  more?: boolean;
  soon: number;
  action: ReactNode;
}) {
  return (
    <header
      data-trash-counts=""
      className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-slate-100 py-3 pl-4 pr-3.5 dark:border-slate-700/60"
    >
      <h2
        id={id}
        className="m-0 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-50"
      >
        {trashCountLabel(count, more)}
      </h2>
      {soon > 0 ? (
        <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-amber-50 px-2 text-xs font-medium tabular-nums text-amber-800 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/25">
          <span aria-hidden className="size-1.5 rounded-full bg-amber-500" />
          <span className="text-optical-line">{soon.toLocaleString()} leaving soon</span>
        </span>
      ) : null}
      <span className="ml-auto flex shrink-0 items-center">{action}</span>
    </header>
  );
}

/** A group's header in the Archive (ArchivePane.tsx): the space's disc (yours, or the team's), its name, how
 *  many, and an action at its right. */
export function TrashGroupHeader({
  id,
  title,
  icon,
  tone,
  count,
  action,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  tone: 'sky' | 'indigo' | 'teal';
  count?: number;
  action?: ReactNode;
}) {
  const TONES = {
    sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/25',
    indigo:
      'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/25',
    teal: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/25',
  } as const;
  return (
    <header className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 dark:border-slate-700/60 dark:bg-slate-900/30">
      <span
        aria-hidden
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 [&_svg]:size-3.5 ${TONES[tone]}`}
      >
        {icon}
      </span>
      <h2
        id={id}
        className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100"
      >
        {title}
      </h2>
      {count !== undefined ? (
        <span className="rounded-full bg-slate-200/70 px-1.5 py-px text-[11px] font-medium tabular-nums text-slate-600 dark:bg-slate-700 dark:text-slate-300">
          <span className="text-optical-line">{count.toLocaleString()}</span>
        </span>
      ) : null}
      <span className="ml-auto flex shrink-0 items-center">{action}</span>
    </header>
  );
}

/** The days an item has left, as a short bar and its words: slate while it has time, amber in the last part of its stay (soonWindow: the last 2 of Free's 7 days, the last 7 of Pro's 30). */
function DaysLeftMeter({
  trashedAt,
  purgeAt,
  now,
}: {
  trashedAt: number;
  purgeAt?: number | null;
  now: number;
}) {
  const days = daysLeft(trashedAt, now, purgeAt);
  const soon = leavingSoon({ trashedAt, purgeAt }, now);
  // Filled against the stay this item was given (7 days on Free, 30 on Pro), so a full week reads as full.
  const fill = Math.max(4, Math.round((days / staySpan({ trashedAt, purgeAt }, now)) * 100));
  return (
    <span
      data-days-left={days}
      data-days-soon={soon ? '' : undefined}
      className={`inline-flex items-center gap-2 text-xs font-medium tabular-nums ${
        soon ? 'text-amber-800 dark:text-amber-200' : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <span
        aria-hidden
        className="relative h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${soon ? 'bg-amber-500' : 'bg-slate-400 dark:bg-slate-500'}`}
          style={{ width: `${fill}%` }}
        />
      </span>
      {deletesIn({ trashedAt, purgeAt }, now)}
    </span>
  );
}

const QUIET_ACTION =
  'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300';

const TrashRow = memo(function TrashRow({
  item,
  now,
  onRestore,
  onPurge,
}: {
  item: ShownItem;
  now: number;
  onRestore: (item: ShownItem) => void;
  onPurge: (item: ShownItem) => void;
}) {
  const name = item.title || 'Untitled';
  return (
    <li
      data-trash-row={item.id}
      className={`group flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition hover:bg-slate-50/80 dark:hover:bg-slate-700/30 ${ROW_COLUMN_RULES}`}
    >
      {/* A deleted item's picture, its sheet greyed: it is out of the way until restored. */}
      <RowThumb item={item} />
      <div className="min-w-[10rem] flex-1">
        <p className="flex min-w-0 items-center gap-1.5">
          <ItemMark item={item} size={14} />
          <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
            {name}
          </span>
        </p>
        <p className={`mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${MUTED}`}>
          <DaysLeftMeter trashedAt={item.trashedAt ?? now} purgeAt={item.purgeAt} now={now} />
          <span>{trashedOnLabel(item)}</span>
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 max-sm:ml-12">
        <Button
          variant="secondary"
          size="xs"
          aria-label={`Restore ${name}`}
          onClick={() => onRestore(item)}
        >
          <RestoreIcon />
          Restore
        </Button>
        <Tooltip label={`Delete Forever: ${name}`}>
          <button
            type="button"
            // The menu's and the editors' panel's words; the name after them, so a voice command
            // saying what the button shows still finds it.
            aria-label={`Delete Forever: ${name}`}
            onClick={() => onPurge(item)}
            className={QUIET_ACTION}
          >
            <TrashIcon />
            <span className="max-sm:sr-only">Delete Forever</span>
          </button>
        </Tooltip>
      </div>
    </li>
  );
});

// A card in the Trash names no place or owner: it is in its space's Trash.
const TRASH_CARD_OPTIONS = { showFolder: false, showOwner: false };

/** One space's Trash (one-explorer.md "A space's tabs"): My Work's (`team` null) or a team's. */
export function TrashPane({
  team,
  mode = 'list',
  items,
  hasMore,
  moreFailed = false,
  loadingMore,
  onLoadMore,
}: {
  team: string | null;
  mode?: 'card' | 'list';
  items: ShownItem[];
  // More pages wait: the counts say "+" and the header none, even while a failed page offers Try Again below.
  hasMore: boolean;
  // The next page failed: Try Again (drawn below the pane) stands in for Show more.
  moreFailed?: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { actions, teamName, openDialog, apps, setApps } = useExplorer();
  const { signedIn } = useExtras();
  const [now] = useState(() => Date.now());
  const [purging, setPurging] = useState<ShownItem | null>(null);
  const space = trashSpace(team, teamName);
  const trash = useTrashTier(team, signedIn);
  const days = trashKeepDays(trash.tier, items, now);
  const soon = useMemo(() => trashSoonCount(items, now), [items, now]);
  const restore = useCallback((item: ShownItem) => void actions.restore(item), [actions]);

  const list = useRef<HTMLDivElement>(null);
  useFocusAfterRemoval(
    list,
    useMemo(() => rowKeys([], items), [items]),
  );

  // The last page takes Show more with it: the keyboard goes on to the first row that page brought
  // (the last there is, when it failed).
  const from = useRef(0);
  const handOver = useFocusHandOver(hasMore && !moreFailed, () => {
    const id = items[Math.min(from.current, items.length - 1)]?.id;
    return id
      ? firstControl(list.current?.querySelector(`[data-trash-row="${CSS.escape(id)}"]`))
      : null;
  });

  // The last row restored or deleted here takes the keyboard with it: it goes to what says the Trash is empty.
  const empty = items.length === 0;
  const held = useRef(!empty);
  useEffect(() => {
    const emptied = held.current && empty;
    held.current = !empty;
    if (emptied && focusLost())
      list.current?.querySelector<HTMLElement>('[data-trash-empty]')?.focus();
  }, [empty]);

  // An empty Trash has only its plan to say how long it keeps: nothing is drawn that the answer would then move.
  if (empty && trash.loading) return <SkeletonRows count={3} />;
  const narrowed = apps !== null;
  return (
    // The pane's whole width at every size (Work Tracker 1913): the cards add columns, the rows stand in columns.
    <div ref={list} className="flex flex-col gap-5">
      <TrashBox
        days={days}
        empty={empty}
        // While the plan loads, a Free stay (the newest item's) is the sign of the offer to come: its room is kept.
        offer={trash.offer}
        offerComing={trash.loading && days !== null && days < TRASH_DAYS}
      />
      {empty ? (
        narrowed ? (
          <TrashEmpty
            days={days}
            title="Nothing From These Apps"
            line="The Trash may hold items from your other apps."
          >
            {apps ? (
              <button type="button" onClick={() => setApps(null)} className={EMPTY_QUIET_LINK}>
                Show All Apps
              </button>
            ) : null}
          </TrashEmpty>
        ) : (
          <TrashEmpty days={days} />
        )
      ) : (
        <section
          aria-labelledby={`trash-${space.key}`}
          data-trash-group={space.key}
          className={PAPER}
        >
          <TrashListHeader
            id={`trash-${space.key}`}
            count={items.length}
            more={hasMore}
            soon={soon}
            action={
              <button
                type="button"
                onClick={() =>
                  openDialog({ kind: 'empty-trash', teamId: team, title: space.title })
                }
                className={`${QUIET_ACTION} relative touch-target-y`}
              >
                <TrashIcon />
                Empty Trash
              </button>
            }
          />
          {mode === 'card' ? (
            <ul data-trash-cards="" className={`${CARD_GRID} p-3 sm:p-4`}>
              {items.map((item) => (
                <li key={item.id} data-trash-row={item.id} className="min-w-0">
                  <FileCard item={item} renaming={false} options={TRASH_CARD_OPTIONS} />
                </li>
              ))}
            </ul>
          ) : (
            // The rows' columns follow the list's own width (ROW_COLUMNS, shared with a team's People).
            <div className={ROW_COLUMNS_FRAME}>
              <ul data-trash-rows="" className={ROW_COLUMNS}>
                {items.map((item) => (
                  <TrashRow
                    key={item.id}
                    item={item}
                    now={now}
                    onRestore={restore}
                    onPurge={setPurging}
                  />
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      {hasMore && !moreFailed ? (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              from.current = items.length;
              handOver();
              onLoadMore();
            }}
            busy={loadingMore}
          >
            {loadingMore ? 'Loading…' : 'Show more'}
          </Button>
        </div>
      ) : null}
      {purging ? (
        <ConfirmDialog
          open
          title={`Delete ${quoted(purging.title || 'Untitled')} for good?`}
          message="This cannot be undone."
          confirmLabel="Delete permanently"
          onCancel={() => setPurging(null)}
          onConfirm={() => {
            const item = purging;
            setPurging(null);
            void actions.purge(item);
          }}
        />
      ) : null}
    </div>
  );
}

/** Offline's Trash (`/explorer/trash?space=offline`): what the app's own Trash holds in this browser. Each opens in
 *  its app, whose own Trash restores or deletes it. */
export function OfflineTrashPane() {
  const { thisBrowser } = useHostExtras();
  const [now] = useState(() => Date.now());
  // In the order they go, as the index lists an account's (one-explorer.md "The Trash").
  const trashed = useMemo(
    () => thisBrowser?.items.filter(localTrashed).sort(compareTrashDue) ?? [],
    [thisBrowser],
  );
  return (
    <div data-explorer-view="trash" data-space="offline">
      {/* Offline's Trash tab: the space's page around it names Offline (one-explorer.md "A space's tabs"). */}
      <PaneHeader />
      <div className="flex flex-col gap-5">
        <TrashBox days={TRASH_DAYS} empty={trashed.length === 0} />
        {trashed.length === 0 ? (
          <TrashEmpty days={TRASH_DAYS} />
        ) : (
          <section
            aria-labelledby="trash-this-browser"
            data-trash-group="this-browser"
            className={PAPER}
          >
            <TrashListHeader
              id="trash-this-browser"
              count={trashed.length}
              soon={trashSoonCount(trashed, now)}
              action={<span className={`text-xs ${MUTED}`}>Open one to restore or delete it.</span>}
            />
            <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {trashed.map((item) => (
                <LocalRow
                  key={item.id}
                  item={item}
                  detail={`Deleted ${DAY_MONTH.format(item.trashedAt!)} · ${daysLeftLabel(item.trashedAt!, now)}`}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
