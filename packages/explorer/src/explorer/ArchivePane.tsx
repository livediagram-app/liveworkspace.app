'use client';

// One space's Archive (one-explorer.md "Archived"), drawn as its Trash is (TrashPane.tsx): the band saying what the
// Archive is for and how many it holds, then the archived files as one card under the space's header: in Card
// View the file card, with Bring Back on it where a Trash card has Restore; in Details View the table, with when each was
// archived, Bring Back, and its menu (Rename, Change Folder, Delete). Nothing here opens: a name says the file is archived and offers to
// bring it back. The list is the view's own paged list, so nothing more is fetched. Offline's Archive lists what this
// browser archived.

import type { Folder } from '@liveworkspace/index-client';
import { useSharedSpace } from '@liveworkspace/ui/own-space';
import { useMemo, useRef } from 'react';
import { Button } from '@liveworkspace/ui';
import type { ShownItem } from '../data/overlay';
import { CARD_GRID, LIST_CARD } from '../ui/classes';
import { MyWorkIcon, TeamIcon } from '../ui/icons';
import { rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import { firstControl, useFocusHandOver } from '../ui/useFocusHandOver';
import {
  OfflineUnread,
  ThisBrowserArchivedGroup,
  useThisBrowserArchived,
} from './ArchivedThisBrowser';
import { useExplorer } from './context';
import { EmptyPane, SkeletonRows } from './EmptyPane';
import { useHostExtras } from './host';
import { FileCard } from './FileCard';
import { DetailsView } from './lazy-panes';
import { PaneHeader, type ViewMode } from './PaneHeader';
import { ArchivedIntro } from './ShelfIntro';
import { TrashGroupHeader } from './TrashPane';
import { trashSpace } from './trash-days';

const NO_FOLDERS: Folder[] = [];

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
  mode: ViewMode;
  items: ShownItem[];
  // More pages wait: the counts say "+", even while a failed page offers Try Again below.
  hasMore: boolean;
  moreFailed?: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { teamName, words, renamingId } = useExplorer();
  const space = trashSpace(team, teamName);
  const shared = useSharedSpace(team);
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
          // Its pages load as its end comes near, so Show more is the cards' alone.
          <DetailsView
            shelf="archive"
            folders={NO_FOLDERS}
            items={items}
            hasMore={hasMore && !moreFailed}
            loadingMore={loadingMore}
            onLoadMore={onLoadMore}
          />
        )}
      </section>
      {mode === 'card' && hasMore && !moreFailed ? (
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
