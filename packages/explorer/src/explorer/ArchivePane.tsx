'use client';

// One space's Archive (one-explorer.md "Archived"), drawn as its Trash is (TrashPane.tsx): the band saying what the
// Archive is for and how many it holds, then the archived files as one card under the space's header. In List each row is
// the file's picture, its name and when it was archived, Bring Back, and its menu (Rename, Change Folder, Delete); in
// Card, the file card, with Bring Back on it where a Trash card has Restore. Nothing here opens: a name says the file is archived and offers to
// bring it back. The list is the view's own paged list, so nothing more is fetched. Offline's Archive lists what this
// browser archived.

import { FILE_KIND } from '@liveworkspace/index-client';
import { useSharedSpace } from '@liveworkspace/ui/own-space';
import { memo, useCallback, useMemo, useRef } from 'react';
import { canBringBackItem } from '@liveworkspace/api-schema/archive-rules';
import { Button } from '@liveworkspace/ui';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import type { ShownItem } from '../data/overlay';
import {
  CARD_GRID,
  LIST_CARD,
  MUTED,
  RENAME_INPUT,
  ROW_COLUMN_RULES,
  ROW_COLUMNS,
  ROW_COLUMNS_FRAME,
} from '../ui/classes';
import { MyWorkIcon, RestoreIcon, TeamIcon } from '../ui/icons';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import { firstControl, useFocusHandOver } from '../ui/useFocusHandOver';
import {
  OfflineUnread,
  ThisBrowserArchivedGroup,
  useThisBrowserArchived,
} from './ArchivedThisBrowser';
import { OnlyYou } from './badges';
import { useExplorer } from './context';
import { EmptyPane, SkeletonRows } from './EmptyPane';
import { useHostExtras } from './host';
import { FileCard } from './FileCard';
import { ItemMenu } from './menus';
import { PaneHeader } from './PaneHeader';
import { RowThumb, useItemBits } from './rows';
import { ArchivedIntro } from './ShelfIntro';
import { TrashGroupHeader } from './TrashPane';
import { trashSpace } from './trash-days';
import { ItemMark } from '../files/FileSign';

const ArchiveRow = memo(function ArchiveRow({
  item,
  renaming,
  onBringBack,
}: {
  item: ShownItem;
  renaming: boolean;
  onBringBack: (item: ShownItem) => void;
}) {
  const { Link } = useExplorer();
  const bits = useItemBits(item);
  const menu = useRowMenu({ disabled: renaming });
  const name = item.title || 'Untitled';
  return (
    <li
      data-archive-row={item.id}
      onContextMenu={menu.onContextMenu}
      className={`group flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition hover:bg-slate-50/80 dark:hover:bg-slate-700/30 ${ROW_COLUMN_RULES}`}
    >
      <RowThumb item={item} />
      <div className="min-w-[10rem] flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <ItemMark item={item} size={14} />
          {renaming ? (
            <InlineRenameInput
              initial={item.title}
              file={item.kind === FILE_KIND}
              ariaLabel={`Rename ${name}`}
              onCommit={bits.commitRename}
              onCancel={bits.cancelRename}
              className={RENAME_INPUT}
            />
          ) : (
            <Link
              href={bits.href}
              className="truncate text-sm font-medium text-slate-800 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300"
            >
              {name}
            </Link>
          )}
        </div>
        <p className={`mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${MUTED}`}>
          <span>{`Archived ${DAY_MONTH.format(item.archivedAt ?? 0)}`}</span>
          {item.archivedAlone ? <OnlyYou /> : null}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 max-sm:ml-12">
        {canBringBackItem(item) ? (
          <Button
            variant="secondary"
            size="xs"
            aria-label={`Bring Back ${name}`}
            onClick={() => onBringBack(item)}
          >
            <RestoreIcon />
            Bring Back
          </Button>
        ) : null}
        <EllipsisTriggerButton {...menu.triggerProps} label={`Menu for ${name}`} />
      </div>
      {menu.open ? (
        <ItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </li>
  );
});

// A card here names no place or owner: it is in its space's Archive.
const CARD_OPTIONS = { showFolder: false, showOwner: false, showAlone: true, bringBack: true };

export function ArchivePane({
  team,
  mode,
  items,
  hasMore,
  moreFailed = false,
  loadingMore,
  onLoadMore,
}: {
  team: string | null;
  mode: 'card' | 'list';
  items: ShownItem[];
  // More pages wait: the counts say "+", even while a failed page offers Try Again below.
  hasMore: boolean;
  moreFailed?: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { actions, teamName, words, renamingId } = useExplorer();
  const space = trashSpace(team, teamName);
  const shared = useSharedSpace(team);
  const bringBack = useCallback((item: ShownItem) => void actions.bringBack(item), [actions]);
  const list = useRef<HTMLDivElement>(null);
  useFocusAfterRemoval(
    list,
    useMemo(() => rowKeys([], items), [items]),
  );
  // The last page takes Show more with it: the keyboard goes on to the first row that page brought.
  const from = useRef(0);
  const handOver = useFocusHandOver(hasMore && !moreFailed, () => {
    const id = items[Math.min(from.current, items.length - 1)]?.id;
    return id
      ? firstControl(list.current?.querySelector(`[data-archive-row="${CSS.escape(id)}"]`))
      : null;
  });

  if (items.length === 0) return <EmptyPane view={{ kind: 'archived', team }} words={words} />;
  return (
    <div ref={list} className="flex flex-col gap-5">
      <ArchivedIntro
        words={words}
        count={items.length}
        more={hasMore}
        space={shared ? space.title : null}
      />
      <section
        aria-labelledby={`archive-${space.key}`}
        data-archive-group={space.key}
        className={LIST_CARD}
      >
        <TrashGroupHeader
          id={`archive-${space.key}`}
          title={space.title}
          icon={team ? <TeamIcon /> : <MyWorkIcon />}
          tone={team ? 'indigo' : 'sky'}
          count={hasMore ? undefined : items.length}
        />
        {mode === 'card' ? (
          <ul data-archive-cards="" className={`${CARD_GRID} p-3 sm:p-4`}>
            {items.map((item) => (
              <li key={item.id} data-archive-row={item.id} className="min-w-0">
                <FileCard item={item} renaming={renamingId === item.id} options={CARD_OPTIONS} />
              </li>
            ))}
          </ul>
        ) : (
          <div className={ROW_COLUMNS_FRAME}>
            <ul data-archive-rows="" className={ROW_COLUMNS}>
              {items.map((item) => (
                <ArchiveRow
                  key={item.id}
                  item={item}
                  renaming={renamingId === item.id}
                  onBringBack={bringBack}
                />
              ))}
            </ul>
          </div>
        )}
      </section>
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
    </div>
  );
}

/** Offline's Archive (`/explorer/archived?space=offline`): what was archived in this browser alone. */
export function OfflineArchivePane() {
  const { words } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const archived = useThisBrowserArchived();
  return (
    <div data-explorer-view="archived" data-space="offline">
      <PaneHeader />
      {thisBrowser?.retry ? (
        <OfflineUnread />
      ) : thisBrowser?.reading ? (
        <SkeletonRows />
      ) : archived.length === 0 ? (
        <EmptyPane view={{ kind: 'archived', offline: true }} words={words} />
      ) : (
        <>
          <ArchivedIntro words={words} count={archived.length} more={false} space={null} />
          <ThisBrowserArchivedGroup first />
        </>
      )}
    </div>
  );
}
