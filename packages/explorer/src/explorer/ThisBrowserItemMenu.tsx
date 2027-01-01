'use client';

// Offline's verbs for one item (open, archive, reload after a move), the pill and Changed line its rows
// and cards carry, shared by the page, the panel and Home's cards; its menu is its own chunk (OfflineItemMenu.tsx, through
// lazy-row-menus.ts). ThisBrowser.tsx re-exports them.

import { useCallback, useState } from 'react';
import {
  bringBackThisBrowserItem,
  setThisBrowserArchived,
  THIS_BROWSER_REFUSED,
  BROWSER_STORAGE_COPY,
  THIS_BROWSER_FOCUS,
  THIS_BROWSER_HOVER,
  THIS_BROWSER_TONE,
  type ThisBrowserItem,
} from '../this-browser';
import { MEDIUM_DATE_TIME } from '@liveworkspace/ui/date-format';
import { relativeSince, useClock } from '../time';
import { quoted } from '../quoted';
import { useExplorer } from './context';
import { BrowserIcon, useHostExtras } from './host';
import type { ThisBrowserHost } from './ThisBrowser';
import { HoverCard, Tooltip } from '@liveworkspace/ui';

// A host's verb that moved an item (Sync, Take Offline) without a page load: the lists load again once it settles,
// whether it moved or not, so they show where the item is now.
export function thenReload(result: Promise<unknown> | void, reloadLists: () => void): void {
  if (result) void result.then(reloadLists, reloadLists);
}

/** Move to Archived for an item kept only in this browser: marked in this browser alone, nothing uploaded
 *  (one-explorer.md "Archived"). Where the host can't write the list (liveworkspace.app), its own `archive` (the
 *  app's action page). */
export function useArchiveLocal(): (item: ThisBrowserItem) => void {
  const { app, toast, hostArchived } = useExplorer();
  const hosted = useHostExtras().thisBrowser?.archive;
  return useCallback(
    (item: ThisBrowserItem) => {
      if (hosted) {
        hosted(item);
        return;
      }
      if (!setThisBrowserArchived(app, item.id, Date.now())) {
        toast.error(THIS_BROWSER_REFUSED);
        return;
      }
      // The one open in the editor is closed now: the host leaves for the Explorer, which says it there.
      if (hostArchived?.(item)) return;
      toast.show(`Moved ${quoted(item.title || 'Untitled')} to Archived.`, { tone: 'success' });
    },
    [app, toast, hostArchived, hosted],
  );
}

/** Bring Back for one in Offline's Archive: to the root of Offline's Files in this browser, or the host's own `bringBack`
 *  (the app's action page). */
export function useBringBackLocal(): (item: ThisBrowserItem) => void {
  const { app, toast } = useExplorer();
  const hosted = useHostExtras().thisBrowser?.bringBack;
  return useCallback(
    (item: ThisBrowserItem) => {
      if (hosted) return hosted(item);
      if (!bringBackThisBrowserItem(app, item.id)) {
        toast.error(THIS_BROWSER_REFUSED);
        return;
      }
      toast.show(`Moved ${quoted(item.title || 'Untitled')} to ${BROWSER_STORAGE_COPY.label}.`, {
        tone: 'success',
      });
    },
    [app, toast, hosted],
  );
}

/** Move to Folder for one: the Explorer's dialog of Offline's folders, or the host's own `move` (the app's action
 *  page, where its folders are). */
export function useMoveLocal(): (item: ThisBrowserItem) => void {
  const { openDialog } = useExplorer();
  const hosted = useHostExtras().thisBrowser?.move;
  return useCallback(
    (item: ThisBrowserItem) =>
      hosted ? hosted(item) : openDialog({ kind: 'move-local-item', item }),
    [openDialog, hosted],
  );
}

/** Which verbs `host` offers on an item: none on one that can't be opened here (another browser's); where the host
 *  can't write the list (`elsewhere`), only those it does itself. */
export function localVerbs(
  host: ThisBrowserHost,
  away: string | null,
): { move: boolean; archive: boolean; remove: boolean } {
  if (away) return { move: false, archive: false, remove: false };
  const here = !host.elsewhere;
  return {
    move: here || Boolean(host.move),
    archive: here || Boolean(host.archive),
    remove: Boolean(host.remove),
  };
}

/** Opens one in its app: the host's `open` (the editor's panel, no page load), else a page load of its address. */
export function openThisBrowserItem(host: ThisBrowserHost, item: ThisBrowserItem): void {
  if (host.open) host.open(item);
  else window.location.assign(host.itemHref(item));
}

let pillSeq = 0;

/** The teal pill every local row and card carries: not colour alone (an icon and the words), its sentence as its
 *  description, and a link to the app's help where the row is not itself a link. Its tone (THIS_BROWSER_TONE) is the
 *  editors' pill's too (@liveworkspace/workbench ThisBrowserPill). */
export function ThisBrowserPill({ inLink = false }: { inLink?: boolean }) {
  const { thisBrowser } = useHostExtras();
  const [id] = useState(() => `this-browser-pill-${++pillSeq}`);
  const body = (
    <>
      <BrowserIcon size={11} />
      <span>{BROWSER_STORAGE_COPY.label}</span>
      <span id={id} className="sr-only">
        {BROWSER_STORAGE_COPY.sentence}
      </span>
    </>
  );
  const className = `inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${THIS_BROWSER_TONE}`;
  if (inLink || !thisBrowser?.helpHref)
    return (
      <Tooltip label={BROWSER_STORAGE_COPY.sentence}>
        <span data-this-browser="" aria-describedby={id} className={className}>
          {body}
        </span>
      </Tooltip>
    );
  return (
    <Tooltip label={BROWSER_STORAGE_COPY.sentence}>
      <a
        data-this-browser=""
        href={thisBrowser.helpHref}
        target="_blank"
        rel="noreferrer"
        aria-describedby={id}
        className={`${className} hover:underline ${THIS_BROWSER_HOVER} ${THIS_BROWSER_FOCUS}`}
      >
        {body}
      </a>
    </Tooltip>
  );
}

/** "Changed 3 hours ago", its full date and time in the reader's locale on hover: Offline's rows, on the page
 *  and in the panel alike. */
export function ChangedAgo({ at }: { at: number }) {
  const now = useClock();
  // A stored date past what a Date holds has no full date to give.
  if (Number.isNaN(new Date(at).getTime())) return <span>Changed</span>;
  return (
    <HoverCard title={MEDIUM_DATE_TIME.format(at)}>
      <time dateTime={new Date(at).toISOString()}>Changed {relativeSince(at, now)}</time>
    </HoverCard>
  );
}
