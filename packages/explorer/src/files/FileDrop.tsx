'use client';

// Dropping files from the computer (one-explorer.md "Dropping files in"): a place takes them where the person can add to
// it, the innermost of two that nest. Everywhere else on the page the drop is refused, so a file let go a little early
// never takes the browser away to it.

import {
  useEffect,
  useId,
  useMemo,
  useSyncExternalStore,
  type DragEvent,
  type ReactNode,
} from 'react';
import type { Placement } from '../types';
import { UploadIcon } from '../ui/icons';
import { isolated } from '../quoted';
import { useFiles } from './context';
import { isFilesDrag, takeDropped } from './uploads/dropped';

const DROP_ATTR = 'data-file-drop';

export type FileDropHandlers = {
  onDragOver?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
  'data-file-drop'?: '';
};

/** A place files can be dropped on; null, or where none can be added, takes nothing. */
export function useFileDrop(place: Placement | null): {
  over: boolean;
  handlers: FileDropHandlers;
  takes: boolean;
} {
  const { uploads, dropping, drop } = useFiles();
  const key = useId();
  const over = useSyncExternalStore(
    dropping.subscribe,
    () => dropping.over() === key,
    () => false,
  );
  const teamId = place?.teamId ?? null;
  const folderId = place?.folderId ?? null;
  const takes = place !== null && uploads === 'ready';
  useEffect(
    () => () => {
      if (dropping.over() === key) dropping.set(null);
    },
    [dropping, key],
  );
  const handlers = useMemo<FileDropHandlers>(
    () =>
      takes
        ? {
            [DROP_ATTR]: '' as const,
            onDragOver: (e) => {
              if (!isFilesDrag(e.dataTransfer)) return;
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = 'copy';
              dropping.set(key);
            },
            onDrop: (e) => {
              if (!isFilesDrag(e.dataTransfer)) return;
              e.preventDefault();
              e.stopPropagation();
              dropping.set(null);
              drop(takeDropped(e.dataTransfer), { teamId, folderId });
            },
          }
        : {},
    [takes, dropping, key, drop, teamId, folderId],
  );
  return { over: takes && over, handlers, takes };
}

/** Refuses a file dropped anywhere that takes none, and puts a place out once the drag has left it. `within`: only for what
 *  is inside it (an app's panel: the rest of that page is the app's own). */
export function FileDropGuard({ within }: { within?: string }) {
  const { dropping, uploads } = useFiles();
  const on = uploads !== null;
  useEffect(() => {
    if (!on) return;
    const at = (e: globalThis.DragEvent) => (e.target instanceof Element ? e.target : null);
    const over = (e: globalThis.DragEvent) => {
      if (!isFilesDrag(e.dataTransfer)) return;
      const el = at(e);
      if (el?.closest(`[${DROP_ATTR}]`)) return;
      dropping.set(null);
      if (within && !el?.closest(within)) return;
      // Something of the page's own that takes files (the Image Gallery) says so first.
      if (e.defaultPrevented) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
    };
    const left = (e: globalThis.DragEvent) => {
      if (e.relatedTarget === null) dropping.set(null);
    };
    const end = () => dropping.set(null);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', left);
    window.addEventListener('drop', end, true);
    window.addEventListener('dragend', end);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', left);
      window.removeEventListener('drop', end, true);
      window.removeEventListener('dragend', end);
    };
  }, [on, dropping, within]);
  return null;
}

/** What a pane wears while files are over it: a dashed edge and, held in view however long the list, where they go. */
export function PaneDropCover({
  over,
  place,
  inset = false,
}: {
  over: boolean;
  place: Placement | null;
  /** Inside the pane's edges and held in its middle: a panel, which scrolls its own content. */
  inset?: boolean;
}) {
  const { placeName } = useFiles();
  if (!over || !place) return null;
  return (
    <div
      aria-hidden
      data-pane-drop=""
      className={`pointer-events-none absolute z-20 ${inset ? 'inset-2' : '-inset-2'} flex min-h-56 justify-center rounded-2xl border-2 border-dashed border-slate-500 bg-slate-500/10 dark:border-slate-300`}
    >
      <div
        className={`sticky ${inset ? 'top-64' : 'top-[calc(100dvh-16.5rem)]'} mt-20 mb-10 flex h-11 max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-slate-800 px-5 text-sm font-semibold text-white shadow-xl dark:bg-slate-200 dark:text-slate-900`}
      >
        <UploadIcon size={16} />
        <span className="text-optical-line min-w-0 truncate">{`Add to ${isolated(placeName(place))}`}</span>
      </div>
    </div>
  );
}

/** A pane that takes files for one place, its list under the cover. */
export function FileDropPane({
  place,
  children,
  className = '',
}: {
  place: Placement | null;
  children: ReactNode;
  className?: string;
}) {
  const { over, handlers } = useFileDrop(place);
  return (
    <div {...handlers} className={`relative ${className}`}>
      {children}
      <PaneDropCover over={over} place={place} />
    </div>
  );
}
