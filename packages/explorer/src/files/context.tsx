'use client';

// Files in one Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Files"): adding them from the Create menu or
// by dropping them, what the lists do once one is in, and the file that is open. Everything heavy (the queue, what draws
// a file's picture, the viewer) is a chunk of its own, fetched with the first file: with none, a page pays for this alone.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FILE_KIND, type Item } from '@liveworkspace/index-client';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { useExplorer } from '../explorer/context';
import { moveFilesCount } from '../explorer/space-tabs/space';
import { useLatest } from '../ui/useLatest';
import type { Placement } from '../types';
import { createFileDropStore, type FileDropStore } from './drop-store';
import type { FilesHost } from './host';
import { createShownLists, type ShownLists } from './shown-lists';
import { onUploaded, startUploads } from './uploads/door';
import type { Dropped } from './uploads/dropped';

const FileViewerLayer = lazyPanel('file-viewer', () =>
  import('./FileViewerLayer').then((m) => m.FileViewerLayer),
);

export type FilesApi = {
  /** Whether files can be added here at all: `sign-in` for a guest, whose Upload Files leads there; null for nowhere. */
  uploads: 'ready' | 'sign-in' | null;
  /** Opens the file picker for a place (or the way to sign in). */
  choose: (place: Placement) => void;
  /** Sends what was dropped on a place. */
  drop: (dropped: Dropped, place: Placement) => void;
  placeName: (place: Placement) => string;
  /** Opens a file over the page. */
  open: (item: Item) => void;
  /** What is being dragged in from the computer, for its targets. */
  dropping: FileDropStore;
  /** The lists on screen, in their order, for the viewer's next and previous. */
  shown: ShownLists;
};

const NOWHERE: FilesApi = {
  uploads: null,
  choose: () => {},
  drop: () => {},
  placeName: () => '',
  open: () => {},
  dropping: createFileDropStore(),
  shown: createShownLists(),
};

const Ctx = createContext<FilesApi>(NOWHERE);
export const useFiles = (): FilesApi => useContext(Ctx);

/** How long the lists wait for more files before they are read again: a batch reads them once or twice, not each time. */
export const REFRESH_MS = 600;

export function FilesProvider({
  host,
  onOpener,
  children,
}: {
  host: FilesHost | null;
  /** Hands the Explorer how a file opens, for its links and menus; null where no file opens here. */
  onOpener: (open: ((item: Item) => void) | null) => void;
  children: ReactNode;
}) {
  const { client, overlay, folders, spaceName, refreshLists, toast } = useExplorer();
  const [dropping] = useState(createFileDropStore);
  const [shown] = useState(createShownLists);
  const uploads = !host || host.signedIn === undefined ? null : host.signedIn ? 'ready' : 'sign-in';
  const latest = useLatest({ host, folders, spaceName });

  const placeName = useCallback(
    ({ folderId, teamId }: Placement) => {
      const now = latest.current;
      return (folderId && now.folders.byId.get(folderId)?.name) || now.spaceName(teamId);
    },
    [latest],
  );
  const send = useCallback(
    (files: readonly File[] | Promise<readonly File[]>, place: Placement) => {
      const now = latest.current.host;
      if (!now) return;
      startUploads(now, files, { ...place, name: placeName(place) }).catch(() =>
        toast.error('Couldn’t start the upload. Check your connection and try again.'),
      );
    },
    [latest, placeName, toast],
  );
  const drop = useCallback(
    (dropped: Dropped, place: Placement) => {
      const found = import('./uploads/drop-files').then((m) => m.filesOfDrop(dropped));
      send(
        found.then((f) => f.files),
        place,
      );
      found.then(
        ({ files, deeper }) => {
          if (files.length === 0) toast.show('There are no files in that folder.');
          else if (deeper) toast.show('Folders inside the folder you dropped were left out.');
        },
        // Its code didn't land: `send` says so.
        () => {},
      );
    },
    [send, toast],
  );

  // One picker for every door, its place noted as it opens.
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<Placement | null>(null);
  const inputId = useId();
  const choose = useCallback(
    (place: Placement) => {
      const now = latest.current.host;
      if (!now) return;
      if (!now.signedIn) {
        if (now.signInHref) window.location.assign(now.signInHref);
        return;
      }
      target.current = place;
      input.current?.click();
    },
    [latest],
  );

  // A file added here or from anywhere else on the page shows without a reload, and its picture once it has one.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = onUploaded(({ item, file }) => {
      if (file) {
        overlay.patch(item.id, { summary: { ...item.summary, file } }).settle();
        return;
      }
      moveFilesCount(client, item, 1);
      timer ??= setTimeout(() => {
        timer = null;
        refreshLists();
      }, REFRESH_MS);
    });
    return () => {
      off();
      if (timer) clearTimeout(timer);
    };
  }, [client, overlay, refreshLists]);

  // The open file: the page's address where it has one, else kept here.
  const [own, setOwn] = useState<Item | null>(null);
  const address = host?.address;
  const openId = address ? address.openId : (own?.id ?? null);
  // The one that was opened, drawn at once with no read of its own.
  const [known, setKnown] = useState<Item | null>(null);
  const open = useCallback(
    (item: Item) => {
      void FileViewerLayer.preload();
      setKnown(item);
      const at = latest.current.host?.address;
      if (at) at.open(item.id);
      else setOwn(item);
    },
    [latest],
  );
  const opens = host !== null;
  useEffect(() => {
    onOpener(opens ? open : null);
    return () => onOpener(null);
  }, [onOpener, opens, open]);

  const value = useMemo<FilesApi>(
    () => ({ uploads, choose, drop, placeName, open, dropping, shown }),
    [uploads, choose, drop, placeName, open, dropping, shown],
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      {uploads === 'ready' ? (
        <input
          ref={input}
          id={inputId}
          type="file"
          multiple
          hidden
          tabIndex={-1}
          aria-hidden
          data-upload-input=""
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            // Empty again, so the same file can be chosen twice.
            e.target.value = '';
            if (files.length && target.current) send(files, target.current);
          }}
        />
      ) : null}
      {host && openId ? (
        <FileViewerLayer
          host={host}
          openId={openId}
          known={known?.id === openId ? known : (address?.item ?? null)}
          onMove={(item) => {
            setKnown(item);
            if (address) address.move(item.id);
            else setOwn(item);
          }}
          onClose={() => (address ? address.close() : setOwn(null))}
        />
      ) : null}
    </Ctx.Provider>
  );
}

/** Notes the files of a list on screen, in its order, so a file opened from it has the next and the previous. `ranked`: this
 *  is the order the list is drawn in, where its pane notes them in another. */
export function useShownFiles(items: readonly Item[], ranked = false): void {
  const { shown } = useFiles();
  const files = useMemo(() => items.filter((i) => i.kind === FILE_KIND), [items]);
  useEffect(() => (files.length ? shown.note(files, ranked) : undefined), [shown, files, ranked]);
}
