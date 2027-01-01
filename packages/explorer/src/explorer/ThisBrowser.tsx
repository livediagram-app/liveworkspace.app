'use client';

// Offline in the Explorer: the host app's items kept only in this browser (this-browser.ts), where the host can
// read them (the Explorer served on the app's own address). They show as liveplanner's own Explorer showed them: a
// sidebar row with their count, a view of their own (`/explorer/offline`), an offline group in the Trash, and
// among Recent in Home's Most Used and Recent. The editor's Explorer panel shows the open one as its This <Kind>. Each
// opens in its app's editor, which does the rest (rename, restore): the index never sees them, so the Explorer only
// lists them. Where the app moves them into the account, each live row also has Sync: in place in the editor's panel
// (`sync`), or, on the Explorer page, a hand-over to the app's editor (this-browser.ts `thisBrowserConvertHref`).
// Most Used and Recent's card of one has Offline's menu (ThisBrowserItemMenu: Open, Sync, Delete where the host can)
// and drags to the Trash or a place (drag.tsx), each through these same verbs.

import { useMemo, type ReactNode } from 'react';
import type { App } from '@liveworkspace/index-client';
import {
  BROWSER_STORAGE_COPY,
  type ThisBrowserConversion,
  type ThisBrowserItem,
} from '../this-browser';
import type { ThisBrowserDrawing } from '../this-browser-previews';
import { MUTED } from '../ui/classes';
import { ArchiveIcon, FolderOutlineIcon, TrashIcon } from '../ui/icons';
import { useExplorer } from './context';
import { useHostExtras } from './host';
import { PaneIconButton } from '../panel/pane-parts';
import { LocalPreview } from './LocalPreview';
import { LocalItemPreview } from './LocalItemPreview';
import { useThisBrowserDrag } from '../drag/drag';
import { useSyncLocal } from './this-browser-space/space';
import { localVerbs, useArchiveLocal, useMoveLocal, ThisBrowserPill } from './ThisBrowserItemMenu';
import { useLocalKind, useLocalUnavailable } from './local-item';
export { useThisBrowserList, useThisBrowserFolders } from './this-browser-store';
export {
  thenReload,
  openThisBrowserItem,
  ThisBrowserPill,
  ChangedAgo,
} from './ThisBrowserItemMenu';
export { ThisBrowserItemMenu } from './lazy-row-menus';

/** What a host hands the Explorer for Offline. */
export type ThisBrowserHost = {
  // Newest change first, live and trashed alike.
  items: readonly ThisBrowserItem[];
  // Where the app opens one.
  itemHref: (item: ThisBrowserItem) => string;
  // The app's help on keeping items in this browser; the pill links there.
  helpHref?: string;
  // Where the app moves one into the person's account (Sync), when it can for this person (signed in). None: no Sync.
  syncHref?: (item: ThisBrowserItem) => string;
  // The editor's panel, which runs the app's own code: opens one in the editor (default: a page load of `itemHref`),
  // moves one into the account in place (Sync, signed in), and deletes one for good (nothing else holds it).
  // Sync's promise settles once the item has moved, and the lists load again then.
  open?: (item: ThisBrowserItem) => void;
  sync?: (item: ThisBrowserItem) => Promise<unknown> | void;
  remove?: (item: ThisBrowserItem) => Promise<void> | void;
  // New in Offline (one-explorer.md "New in Offline"): makes the app's kind kept only in this browser, filed in the
  // local folder `folderId` (null: Offline's root). Only a host whose app's new-item route reads `?offline=` has it
  // (`thisBrowserNewHref`); without it Offline's New makes only folders. `variant`: one of the app's other ways to make
  // its kind (APP_CREATE_VARIANTS, livehuddle's Start a Meeting).
  create?: (folderId: string | null, variant?: string) => void;
  // The Explorer page: where the app runs a Take Offline or Sync handed over at `/explorer/offline?convert=…&item=…`
  // (an older `/offline` link, redirected): the item's own address in its editor, which asks first.
  handOverHref?: (conversion: ThisBrowserConversion, id: string) => string;
  // The app's own drawing of one, from its offline store (one-explorer.md "Offline previews"): asked for a missing or
  // stale picture on an idle moment and kept in this browser's preview store for every Explorer on the origin. Only
  // a host running the app's code has it (the editor's panel); without it the Explorer shows what the app kept.
  drawPreview?: (item: ThisBrowserItem) => Promise<ThisBrowserDrawing>;
  // A host that can't write the list itself (liveworkspace.app, one-explorer.md "Offline on liveworkspace.app"): it
  // lists the pointers the apps send. No folders, New Folder or drops, and nothing drags; each verb goes through the
  // host (`syncHref`, `remove`, `archive`, `move`: the app's action page) or isn't offered.
  elsewhere?: boolean;
  // Each item's own app, where the list holds several apps' items: its mark, kind and picture. Default: the page's.
  appOf?: (item: ThisBrowserItem) => App;
  // Why an item can't be opened here (another browser's: "Offline on another browser"), or null. Its row, card and
  // menu are disabled and say why.
  unavailable?: (item: ThisBrowserItem) => string | null;
  // Move to Archived and Move to Folder where the host does them itself (`elsewhere`): the app's action page.
  archive?: (item: ThisBrowserItem) => void;
  move?: (item: ThisBrowserItem) => void;
  // Bring Back from Offline's Archive, the same way.
  bringBack?: (item: ThisBrowserItem) => void;
  // The list isn't in yet, where it is read from elsewhere: nothing is counted or called empty until it is.
  reading?: boolean;
  // The list couldn't be read: asks again. Offline then says so rather than that it holds nothing.
  retry?: () => void;
};

export { BROWSER_STORAGE_COPY };

/** What Offline says with nothing kept, on the page and in the panel. */
export const THIS_BROWSER_EMPTY = 'Nothing is kept Offline.';
export { LocalPreview, LocalItemPreview };

// Live: out of the app's Trash and out of Archived (one-explorer.md "Archived"), which only Archived lists.
const live = (i: ThisBrowserItem) => i.trashedAt === null && !i.archivedAt;
export const localTrashed = (i: ThisBrowserItem) => i.trashedAt !== null && !i.archivedAt;
/** Archived in this browser, newest first. */
export const localArchived = (i: ThisBrowserItem) => i.trashedAt === null && Boolean(i.archivedAt);

/** The live items, newest change first. */
export function useThisBrowserItems(): { host: ThisBrowserHost | null; live: ThisBrowserItem[] } {
  const { thisBrowser } = useHostExtras();
  const items = useMemo(() => thisBrowser?.items.filter(live) ?? [], [thisBrowser]);
  return { host: thisBrowser, live: items };
}

/** Most Used and Recent's merge: the opened ones among `recent`, by the same rule (last opened first), at most `max`. */
export function mergeOpened<T extends { lastOpenedAt: number | null }>(
  recent: readonly T[],
  local: readonly ThisBrowserItem[],
  max: number,
): (T | ThisBrowserItem)[] {
  const opened = local.filter((i) => i.lastOpenedAt !== null);
  if (opened.length === 0) return [...recent];
  return [...recent, ...opened]
    .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
    .slice(0, Math.max(max, recent.length));
}

const SYNC_LINK =
  'mr-3 shrink-0 rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:bg-slate-800';

/** One item kept in this browser, as a row: Offline's list (ThisBrowserPane.tsx) and the Trash's group. One that
 *  can't be opened here (another browser's) is no link: it says why, with none of the verbs. */
export function LocalRow({
  item,
  detail,
  sync = false,
}: {
  item: ThisBrowserItem;
  detail: ReactNode;
  // Offer Sync and Delete beside it (a live row, where the host can).
  sync?: boolean;
}) {
  const { thisBrowser } = useHostExtras();
  const { openDialog } = useExplorer();
  const kind = useLocalKind(item);
  const away = useLocalUnavailable(item);
  const archive = useArchiveLocal();
  const move = useMoveLocal();
  const syncLocal = useSyncLocal();
  const drag = useThisBrowserDrag(item);
  const name = item.title || 'Untitled';
  const verbs = sync && !away;
  const offered = thisBrowser && sync ? localVerbs(thisBrowser, away) : null;
  // A row in a local folder syncs through the dialog that keeps its place; one at the root as it always did.
  const syncHref = verbs && !item.folderId ? thisBrowser?.syncHref?.(item) : undefined;
  const body = (
    <>
      <LocalItemPreview item={item} iconSize={14} className="h-8 w-8 shrink-0 rounded-lg" framed />
      <span className="flex min-w-0 flex-1 flex-col">
        {/* On a phone a long title takes its line and the pill goes under it; wider, the title truncates beside it. */}
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 sm:flex-nowrap">
          <span className="max-w-full truncate text-sm font-medium text-slate-800 dark:text-slate-100">
            {name}
          </span>
          <ThisBrowserPill inLink />
        </span>
        <span className={`text-xs ${MUTED}`}>
          {away ? <span data-this-browser-away="">{away}</span> : detail}
        </span>
      </span>
    </>
  );
  return (
    // On a phone the actions take a line of their own under the title: beside it they left the title no room.
    <li
      data-this-browser-row={item.id}
      className="flex flex-wrap items-center justify-end pb-2 sm:flex-nowrap sm:pb-0"
      {...(verbs ? drag : {})}
    >
      {away ? (
        <span
          aria-disabled="true"
          className="flex min-w-0 flex-1 basis-full cursor-not-allowed items-center gap-3 px-4 py-3 opacity-70 sm:basis-auto"
        >
          {body}
        </span>
      ) : (
        <a
          href={thisBrowser?.itemHref(item)}
          className="flex min-w-0 flex-1 basis-full items-center sm:basis-auto gap-3 px-4 py-3 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500 dark:hover:bg-slate-800/60"
        >
          {body}
        </a>
      )}
      {away ? (
        // Its Open, there but disabled, saying why (one-explorer.md "Offline on liveworkspace.app").
        <button
          type="button"
          aria-disabled="true"
          aria-label={`Open ${name}`}
          aria-description={away}
          className="mr-3 shrink-0 cursor-not-allowed rounded-md px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-500"
        >
          Open
        </button>
      ) : null}
      {syncHref ? (
        <a href={syncHref} aria-label={`Sync ${kind.one}: ${name}`} className={SYNC_LINK}>
          Sync {kind.one}
        </a>
      ) : verbs && syncLocal ? (
        <button
          type="button"
          aria-label={`Sync ${kind.one}: ${name}`}
          onClick={() => syncLocal(item)}
          className={`${SYNC_LINK} cursor-pointer`}
        >
          Sync {kind.one}
        </button>
      ) : null}
      {offered?.move ? (
        <span className="mr-1 shrink-0">
          <PaneIconButton label={`Move to Folder: ${name}`} onClick={() => move(item)}>
            <FolderOutlineIcon />
          </PaneIconButton>
        </span>
      ) : null}
      {offered?.archive ? (
        <span className="mr-1 shrink-0">
          <PaneIconButton label={`Move to Archived: ${name}`} onClick={() => archive(item)}>
            <ArchiveIcon />
          </PaneIconButton>
        </span>
      ) : null}
      {offered?.remove ? (
        // For good, asked first: the panel's Offline rows do the same (liveworkspace/docs/specs/004-index/one-explorer.md "Offline").
        <span className="mr-3 shrink-0">
          <PaneIconButton
            label={`Delete ${name}`}
            tone="danger"
            onClick={() => openDialog({ kind: 'delete-local', item })}
          >
            <TrashIcon />
          </PaneIconButton>
        </span>
      ) : null}
    </li>
  );
}

/** How many of the host's local items are in Offline's Archive: null while that isn't known (still read, or it
 *  couldn't be). */
export function useThisBrowserArchivedCount(): number | null {
  const { thisBrowser } = useHostExtras();
  return useMemo(() => {
    if (thisBrowser?.reading || thisBrowser?.retry) return null;
    return thisBrowser?.items.filter(localArchived).length ?? 0;
  }, [thisBrowser]);
}

/** How many of the host's local items wait in its Trash. */
export function useThisBrowserTrashed(): number {
  const { thisBrowser } = useHostExtras();
  return useMemo(() => thisBrowser?.items.filter(localTrashed).length ?? 0, [thisBrowser]);
}
