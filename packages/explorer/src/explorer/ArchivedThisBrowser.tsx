'use client';

// Archived's Offline group (liveworkspace/docs/specs/004-index/one-explorer.md "Archived"): what the host app
// keeps only in this browser and the person archived here (this-browser.ts `setThisBrowserArchived`). Each row has its
// local picture and the Offline pill, and is closed: a click says it is archived, Bring Back puts it back in Offline's
// Files, Rename writes its new name into the app's offline store (this-browser-record.ts, as its editor would), Change
// Folder moves it back Offline (or, signed in, syncs it into the account), and Delete removes it for good where the host
// deletes. On liveworkspace.app, which can't write the app's store, they are the app's pointers: each verb is the app's
// action page, Rename isn't offered, and another browser's says so and offers nothing.

import { useCallback, useMemo, useRef, useState } from 'react';
import { Button } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { localArchived, ChangedAgo, ThisBrowserPill, BROWSER_STORAGE_COPY } from './ThisBrowser';
import type { ThisBrowserItem } from '../this-browser';
import { LIST_CARD, MUTED } from '../ui/classes';
import { FolderOutlineIcon, PencilIcon, RestoreIcon, TrashIcon } from '../ui/icons';
import { RENAME_INPUT } from '../ui/classes';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { renameThisBrowserRecord } from '../this-browser-record';
import { quoted } from '../quoted';
import { PaneIconButton } from '../panel/pane-parts';
import { useExplorer } from './context';
import { useHostExtras } from './host';
import { useLocalUnavailable } from './local-item';
import { useBringBackLocal } from './ThisBrowserItemMenu';
import { rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import { LocalItemPreview } from './LocalItemPreview';

/** Renames one archived here, in the app's offline store and Offline's list; a toast says when it couldn't. */
function useRenameLocal(): (item: ThisBrowserItem, title: string) => Promise<boolean> {
  const { app, toast } = useExplorer();
  return useCallback(
    async (item: ThisBrowserItem, title: string) => {
      const next = title.trim();
      if (!next || next === item.title) return true;
      const done = (await renameThisBrowserRecord(app, item.id, next)) === 'renamed';
      if (!done) toast.error(`Couldn’t rename ${quoted(item.title || 'Untitled')}. Try again.`);
      return done;
    },
    [app, toast],
  );
}

/** The host's items archived in this browser, newest first. */
export function useThisBrowserArchived(): ThisBrowserItem[] {
  const { thisBrowser } = useHostExtras();
  return useMemo(
    () =>
      (thisBrowser?.items.filter(localArchived) ?? []).sort(
        (a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0),
      ),
    [thisBrowser],
  );
}

export function ThisBrowserArchivedGroup({ first = false }: { first?: boolean }) {
  const { openDialog } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const archived = useThisBrowserArchived();
  // The rows come and go under the keyboard (Bring Back, Delete): focus goes on to the next one, as a space's do.
  const list = useRef<HTMLUListElement>(null);
  useFocusAfterRemoval(
    list,
    useMemo(() => rowKeys([], archived), [archived]),
  );
  if (archived.length === 0) return null;
  const move = thisBrowser?.elsewhere ? thisBrowser.move : undefined;
  return (
    <section
      aria-labelledby="archived-this-browser"
      data-archived-group="this-browser"
      className={`${LIST_CARD} ${first ? '' : 'mt-6'}`}
    >
      <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-700/60">
        <h2
          id="archived-this-browser"
          className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100"
        >
          {BROWSER_STORAGE_COPY.label}
        </h2>
        <span className={`text-xs ${MUTED}`}>
          {thisBrowser?.elsewhere
            ? 'Archived in your browser, never uploaded.'
            : 'Archived here, never uploaded.'}
        </span>
      </header>
      <ul ref={list} className="divide-y divide-slate-100 dark:divide-slate-700/60">
        {archived.map((item) => (
          <ArchivedLocalRow
            key={item.id}
            item={item}
            onOpen={() => openDialog({ kind: 'archived-local', item })}
            onRename={!thisBrowser?.elsewhere}
            onMove={() => (move ? move(item) : openDialog({ kind: 'move-local', item }))}
            onDelete={
              thisBrowser?.remove ? () => openDialog({ kind: 'delete-local', item }) : undefined
            }
          />
        ))}
      </ul>
    </section>
  );
}

/** Offline's list couldn't be read (liveworkspace.app reads it from the index): said in place of an empty state, which
 *  would claim nothing is there (one-explorer.md "When the pointers can't be reached"). */
export function OfflineUnread({ className = '' }: { className?: string }) {
  const retry = useHostExtras().thisBrowser?.retry;
  if (!retry) return null;
  return (
    <div data-offline-unread="" className={className}>
      <Callout tone="error" size="md" action={{ label: 'Try Again', onSelect: retry }}>
        Couldn’t check what’s kept Offline.
      </Callout>
    </div>
  );
}

const ROW_BODY =
  'flex min-w-0 flex-1 basis-full items-center gap-3 px-4 py-3 text-left sm:basis-auto';

function ArchivedLocalRow({
  item,
  onOpen,
  onRename,
  onMove,
  onDelete,
}: {
  item: ThisBrowserItem;
  onOpen: () => void;
  // Whether the host can rename it in place.
  onRename: boolean;
  onMove: () => void;
  onDelete?: () => void;
}) {
  const rename = useRenameLocal();
  const bringBack = useBringBackLocal();
  const away = useLocalUnavailable(item);
  const [renaming, setRenaming] = useState(false);
  const name = item.title || 'Untitled';
  const preview = (
    <LocalItemPreview item={item} iconSize={14} className="h-8 w-8 shrink-0 rounded-lg" framed />
  );
  if (renaming)
    return (
      <li
        data-this-browser-row={item.id}
        data-archived=""
        className="flex items-center gap-3 px-4 py-3"
      >
        {preview}
        <InlineRenameInput
          initial={item.title}
          ariaLabel={`Rename ${name}`}
          onCommit={(title) => {
            setRenaming(false);
            void rename(item, title);
          }}
          onCancel={() => setRenaming(false)}
          className={RENAME_INPUT}
        />
      </li>
    );
  const body = (
    <>
      {preview}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
            {name}
          </span>
          <ThisBrowserPill inLink />
        </span>
        <span className={`text-xs ${MUTED}`}>
          {away ? (
            <span data-this-browser-away="">{away}</span>
          ) : (
            <ChangedAgo at={item.updatedAt} />
          )}
        </span>
      </span>
    </>
  );
  if (away)
    return (
      <li data-this-browser-row={item.id} data-archived="" className="flex items-center">
        <span aria-disabled="true" className={`${ROW_BODY} cursor-not-allowed opacity-70`}>
          {body}
        </span>
      </li>
    );
  return (
    // On a phone the actions take a line of their own under the title, as Offline's own rows' do.
    <li
      data-this-browser-row={item.id}
      data-archived=""
      className="flex flex-wrap items-center justify-end pb-2 sm:flex-nowrap sm:pb-0"
    >
      <button
        type="button"
        onClick={onOpen}
        className={`${ROW_BODY} cursor-pointer transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500 dark:hover:bg-slate-800/60`}
      >
        {body}
      </button>
      <span className="mr-3 flex shrink-0 items-center gap-1">
        <Button
          variant="secondary"
          size="xs"
          aria-label={`Bring Back ${name}`}
          onClick={() => bringBack(item)}
        >
          <RestoreIcon />
          Bring Back
        </Button>
        {onRename ? (
          <PaneIconButton label={`Rename ${name}`} onClick={() => setRenaming(true)}>
            <PencilIcon />
          </PaneIconButton>
        ) : null}
        <PaneIconButton label={`Change Folder: ${name}`} onClick={onMove}>
          <FolderOutlineIcon />
        </PaneIconButton>
        {onDelete ? (
          <PaneIconButton label={`Delete ${name}`} tone="danger" onClick={onDelete}>
            <TrashIcon />
          </PaneIconButton>
        ) : null}
      </span>
    </li>
  );
}
