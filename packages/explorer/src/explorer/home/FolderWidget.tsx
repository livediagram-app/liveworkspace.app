'use client';

// A Folder widget on Home's dashboard (one-explorer.md "Widgets you add"): one folder's items, last changed first, from
// one items read of the folder (the folder view's own list, so the overlay applies as there). Wide,
// Home's file cards (the dog-ear sheet, compact) in a grid; narrow, rows with the dog-ear thumbnail. The heading names the folder and its space, with Change Folder and Open. A
// folder deleted or out of reach says so, with Change Folder and Remove. Loaded on its own, only once added.

import { useShownFiles } from '../../files/context';
import { memo, useMemo, type ReactNode } from 'react';
import type { ShownItem } from '../../data/overlay';
import { useItemList } from '../../data/useItemList';
import { viewList } from '../../data/viewLists';
import { relativeSince, useNow } from '../../time';
import { FOCUS_RING, MUTED, SECTION_LINK, SKELETON } from '../../ui/classes';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { useFolderElsewhere } from '../FolderInside';
import { DashEmpty } from './DashEmpty';
import { DashPanel, PanelEmpty, PanelLink } from './DashPanel';
import { HomeFileCard } from './HomeFileCard';
import { AiMark, HomeItemMenu, HomeItemName, HomeThumb, useHomeItem } from './HomeItem';
import type { Look } from './RecentWidget';
import { bodyHeight, rowsOf } from './rows';

/** The view a folder opens in: its team's, or My Work's. */
export const folderView = (id: string, teamId: string | null): ExplorerView =>
  teamId ? { kind: 'team', id: teamId, folderId: id } : { kind: 'folder', id };

/** A folder's items, last changed first, `max` of them. */
export function folderShown<T extends { updatedAt: number; id: string }>(
  items: readonly T[],
  max: number,
): T[] {
  return [...items]
    .sort((a, b) => b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1))
    .slice(0, max);
}

export default function FolderWidget({
  folderId,
  look,
  editBar,
  steady = false,
  onChange,
  onRemove,
  className = '',
}: {
  folderId: string;
  look: Look;
  editBar?: ReactNode;
  steady?: boolean;
  /** Change Folder: the picker, this widget's folder chosen. */
  onChange: () => void;
  onRemove: () => void;
  className?: string;
}) {
  const { client, overlay, epoch, folders, spaceName, navigate, only, returns } = useExplorer();
  const folder = folders.byId.get(folderId) ?? null;
  const gone = !folder && !folders.loading && !folders.error;
  const wide = look === 'wide';
  const list = useMemo(
    () => viewList(client, { kind: 'folder', id: folderId }, undefined, null, only),
    [client, folderId, only],
  );
  const state = useItemList({
    key: `home-folder:${list?.key ?? folderId}`,
    load: list!.load,
    overlay,
    belongs: list?.belongs,
    epoch,
    fresh: returns,
    enabled: !gone,
  });
  const elsewhere = useFolderElsewhere(
    folderId,
    !gone && !state.loading && !state.error && state.items.length === 0,
  );
  const max = rowsOf('folder', look);
  const shown = useMemo(() => folderShown(state.items, max), [state.items, max]);
  useShownFiles(shown);
  const inside = folder ? folders.childrenOf(folder.id, folder.teamId).length : 0;
  const space = folder ? spaceName(folder.teamId) : null;
  const view = folder ? folderView(folder.id, folder.teamId) : null;
  const loading = !gone && (folders.loading || (state.loading && state.items.length === 0));
  const title = folder?.name ?? 'Folder';

  return (
    <DashPanel
      id={`folder-${folderId}`}
      title={title}
      count={space}
      busy={loading}
      editBar={editBar}
      minBody={steady ? bodyHeight('folder', look, inside > 0 ? 32 : 0) : undefined}
      className={className}
      aside={
        gone ? null : (
          <>
            <button
              type="button"
              onClick={onChange}
              className={`${SECTION_LINK} cursor-pointer ${FOCUS_RING}`}
            >
              Change Folder
            </button>
            {view ? <PanelLink view={view} label="Open" /> : null}
          </>
        )
      }
    >
      {gone ? (
        <DashEmpty
          kind="gone"
          title="This folder is gone"
          action={{ label: 'Change Folder', onSelect: onChange }}
          second={{ label: 'Remove', onSelect: onRemove }}
        >
          It was deleted, or you can no longer open it.
        </DashEmpty>
      ) : loading ? (
        <FolderSkeleton wide={wide} />
      ) : state.error && state.items.length === 0 ? (
        <PanelEmpty>
          Couldn’t load this folder.{' '}
          <button
            type="button"
            onClick={state.retry}
            className={`${SECTION_LINK} cursor-pointer ${FOCUS_RING}`}
          >
            Try Again
          </button>
        </PanelEmpty>
      ) : shown.length === 0 ? (
        <DashEmpty
          kind="folder"
          title={elsewhere?.title ?? 'This folder is empty'}
          action={view ? { label: 'Open Folder', onSelect: () => navigate(view) } : null}
        >
          {elsewhere?.description ?? 'New items saved here show up on Home.'}
        </DashEmpty>
      ) : (
        <>
          <ul
            className={
              wide
                ? 'grid grid-cols-[repeat(auto-fill,minmax(11.75rem,1fr))] gap-3 p-2'
                : 'grid gap-0.5'
            }
          >
            {shown.map((item) => (
              <li key={item.id} className="min-w-0">
                {wide ? <FolderCard item={item} /> : <FolderRow item={item} />}
              </li>
            ))}
          </ul>
          {inside > 0 ? (
            <p className={`mt-auto px-2 pb-1 pt-2 text-[12px] leading-4 ${MUTED}`}>
              {inside === 1 ? '1 folder inside' : `${inside} folders inside`}
            </p>
          ) : null}
        </>
      )}
    </DashPanel>
  );
}

function FolderSkeleton({ wide }: { wide: boolean }) {
  if (wide)
    return (
      <div
        aria-hidden
        className="grid grid-cols-[repeat(auto-fill,minmax(11.75rem,1fr))] gap-3 p-2"
      >
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className={`h-[196px] rounded-[18px] ${SKELETON}`} />
          </div>
        ))}
      </div>
    );
  return (
    <div aria-hidden className="flex flex-col">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex min-h-14 items-center gap-3 p-2">
          <div className={`size-10 shrink-0 rounded-[10px] ${SKELETON}`} />
          <div className="flex flex-1 flex-col gap-1.5">
            <div className={`h-3.5 w-3/4 ${SKELETON}`} />
            <div className={`h-2.5 w-1/3 ${SKELETON}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

const Changed = ({ at }: { at: number }) => {
  const now = useNow();
  return <>{now ? `Changed ${relativeSince(at, now)}` : ' '}</>;
};

const FolderRow = memo(function FolderRow({ item }: { item: ShownItem }) {
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  return (
    <div
      data-item-card={item.id}
      className="group relative min-w-0"
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`flex min-h-14 min-w-0 items-center gap-3 rounded-[14px] p-2 pr-11 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
      >
        <HomeThumb item={item} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <HomeItemName
              handle={handle}
              item={item}
              className="text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100"
            />
            <AiMark item={item} />
          </span>
          <span className={`truncate text-xs leading-[18px] ${MUTED}`}>
            <Changed at={item.updatedAt} />
          </span>
        </span>
      </Link>
      <span className="absolute right-2 top-1/2 -translate-y-1/2">
        <HomeItemMenu handle={handle} item={item} />
      </span>
    </div>
  );
});

/** A wide Folder widget's card: Home's file card, the dog-ear sheet as Recent's, saying when it changed. */
const FolderCard = memo(function FolderCard({ item }: { item: ShownItem }) {
  return <HomeFileCard item={item} />;
});
