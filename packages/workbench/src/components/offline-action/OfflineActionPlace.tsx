'use client';

// Sync's question on the action page (liveworkspace/docs/specs/004-index/one-explorer.md "Where Sync puts it"): where the
// item will go, found as the editor's panel finds it (@liveworkspace/explorer/sync-into-place), said in one framed line
// before anything is synced. The main button waits while the account's folders load; Cancel never does.

import { useEffect, useState } from 'react';
import type { IndexClient } from '@liveworkspace/index-client';
import {
  listAllFolders,
  useOfferedPlace,
  type FoldersRead,
  type OfferedPlace,
} from '@liveworkspace/explorer/sync-into-place';
import { Button } from '@liveworkspace/ui';
import { ACTION_BUTTON, ACTIONS } from './OfflineActionCard';

// An item at the top of Offline goes to the top of the person's own space: nothing to look for.
const TOP = { folderId: null, teamId: null };
const LOADING: FoldersRead = { folders: [], loading: true, error: false };

/** The folders of the person's own space, read only for an item that sits in a local one. */
function useOwnFolders(client: Pick<IndexClient, 'listFolders'>, wanted: boolean): FoldersRead {
  const [read, setRead] = useState(LOADING);
  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const settle = (next: FoldersRead) => {
      if (!controller.signal.aborted) setRead(next);
    };
    listAllFolders(client, controller.signal, 'personal').then(
      (folders) => settle({ folders, loading: false, error: false }),
      () => settle({ folders: [], loading: false, error: true }),
    );
    return () => controller.abort();
  }, [client, wanted]);
  return read;
}

/** The question: `named` is the item's local folder (null: the top of Offline), `own` the person's own space by name. */
export function SyncQuestion({
  title,
  message,
  confirmLabel,
  named,
  own,
  client,
  onSync,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  named: string | null;
  own: string;
  client: Pick<IndexClient, 'listFolders'>;
  onSync: (offered: OfferedPlace) => void;
  onCancel: () => void;
}) {
  const offered = useOfferedPlace(
    named === null ? TOP : { named },
    useOwnFolders(client, named !== null),
  );
  return (
    <>
      <h1 className="text-lg font-semibold text-balance text-slate-900 dark:text-slate-100">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-pretty text-slate-600 dark:text-slate-400">
        {message}
      </p>
      <PlaceLine named={named} own={own} offered={offered} />
      <div className={ACTIONS}>
        <Button size="md" variant="secondary" className={ACTION_BUTTON} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          size="md"
          className={ACTION_BUTTON}
          busy={offered === null}
          onClick={() => offered && onSync(offered)}
        >
          {confirmLabel}
        </Button>
      </div>
    </>
  );
}

/** Where it goes, and why when that isn't the folder of its name. */
function placeWords(named: string | null, own: string, offered: OfferedPlace | null) {
  if (!offered) return { line: `Finding ${named}…`, under: `In ${own}` };
  if (offered.folder) return { line: `Into ${offered.folder.name}, in ${own}`, under: null };
  const line = `Into ${own}`;
  if (named === null) return { line, under: null };
  return {
    line,
    under: offered.unread
      ? 'Your folders couldn’t be loaded just now.'
      : `There’s no ${named} folder there.`,
  };
}

function PlaceLine({
  named,
  own,
  offered,
}: {
  named: string | null;
  own: string;
  offered: OfferedPlace | null;
}) {
  const { line, under } = placeWords(named, own, offered);
  return (
    // A live region from the start, so the offer is heard once, as it settles. Two lines tall throughout when a folder is
    // looked for, so the buttons under it never move as it settles.
    <div
      role="status"
      aria-atomic="true"
      data-offline-place={offered ? 'offered' : 'finding'}
      className={`relative mt-4 flex w-full items-center gap-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left dark:border-slate-700 dark:bg-slate-800/50 ${
        named === null ? '' : 'min-h-16'
      }`}
    >
      <FolderGlyph
        at={offered && !offered.folder ? 'account' : 'folder'}
        chosen={offered !== null}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium break-words text-slate-900 dark:text-slate-100">
          {line}
        </span>
        {under ? (
          <span className="mt-0.5 block text-xs break-words text-slate-600 dark:text-slate-400">
            {under}
          </span>
        ) : null}
      </span>
      {offered ? null : (
        <span aria-hidden className="absolute inset-x-0 bottom-0 block h-0.5 overflow-hidden">
          <span className="ofa-bar block h-full w-2/5 bg-brand-500 dark:bg-brand-400" />
        </span>
      )}
    </div>
  );
}

const GLYPHS = {
  folder:
    'M1.75 4.25c0-.83.67-1.5 1.5-1.5h3l1.5 1.75h5c.83 0 1.5.67 1.5 1.5v5.75c0 .83-.67 1.5-1.5 1.5h-9.5c-.83 0-1.5-.67-1.5-1.5Z',
  // Offline's top: this browser.
  browser:
    'M3.75 2.75h8.5a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-6.5a2 2 0 0 1 2-2ZM1.75 6h12.5',
  // The top of the person's own space: the account, drawn as the cloud the item rises into.
  account: 'M4.5 12.75h7a2.75 2.75 0 0 0 .4-5.47 4 4 0 0 0-7.75-.9A3.2 3.2 0 0 0 4.5 12.75Z',
};

/** Where an item can go: a folder, this browser's top, or the top of the person's own space. */
export function FolderGlyph({ at, chosen }: { at: keyof typeof GLYPHS; chosen: boolean }) {
  const tone = chosen ? 'text-brand-700 dark:text-brand-300' : 'text-slate-400';
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className={`size-4 shrink-0 ${tone}`}
    >
      <path d={GLYPHS[at]} />
    </svg>
  );
}
