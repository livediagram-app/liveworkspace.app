'use client';

// The Explorer page's one Drive state (useDriveMarks), for the parts drawn away from the items: the bottom bar's sync
// icon and each space's Sync Enabled pill (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync indicator",
// "A space's Sync Enabled pill"). Null outside the page, for a guest, and for someone in no space with a sync.

import { createContext, lazy, Suspense, useContext, useMemo, type ReactNode } from 'react';
import { runsOf } from './sync-state';
import type { DriveMarks, ExplorerDriveHost } from './useDriveMarks';

const DriveSyncContext = createContext<DriveMarks | null>(null);
// The host's Drive, synced or not: a space's Google Drive card asks it whatever the marks say.
const DriveHostContext = createContext<ExplorerDriveHost | null>(null);
// The marks read again, whether or not any space had a sync at the last answer.
const DriveRereadContext = createContext<() => Promise<void>>(async () => {});

export function DriveSyncProvider({
  host,
  marks,
  children,
}: {
  host: ExplorerDriveHost | null | undefined;
  marks: DriveMarks;
  children: ReactNode;
}) {
  const value = useMemo(() => (host && marks.spaces.size > 0 ? marks : null), [host, marks]);
  return (
    <DriveHostContext.Provider value={host ?? null}>
      <DriveRereadContext.Provider value={marks.reread}>
        <DriveSyncContext.Provider value={value}>{children}</DriveSyncContext.Provider>
      </DriveRereadContext.Provider>
    </DriveHostContext.Provider>
  );
}

/** The host's Drive (null where it has none), for a space's Google Drive card. */
export function useDriveHost(): ExplorerDriveHost | null {
  return useContext(DriveHostContext);
}

/** Has the page's marks, pill and sync icon read again: a space's card calls it when its sync changes. */
export function useDriveReread(): () => Promise<void> {
  return useContext(DriveRereadContext);
}

/** The Drive state while a space of theirs has a sync; null otherwise (nothing Drive's shows). */
export function useDriveSync(): DriveMarks | null {
  return useContext(DriveSyncContext);
}

// The bottom bar's sync icon and a space's pill, from their own chunks: only someone with a synced space draws them, so
// their code (the icon's popover, its words and buttons, the Drive logo) stays out of the Explorer's first load (site.md
// "Performance and limits"). The context says yes first; only then does the chunk load.
const Sync = lazy(() => import('./DriveSyncButton').then((m) => ({ default: m.DriveSyncButton })));
const Pill = lazy(() => import('./DriveSyncPill').then((m) => ({ default: m.DriveSyncPill })));

/** The bottom bar's sync icon, for whoever runs a space with a sync; `className` is the bar's control chrome. */
export function LazyDriveSyncButton({ className }: { className: string }) {
  const sync = useDriveSync();
  if (!sync || runsOf(sync).next().done) return null;
  return (
    <Suspense fallback={null}>
      <Sync className={className} />
    </Suspense>
  );
}

/** A space's Sync Enabled pill, for everyone in it while it has a sync. */
export function LazyDriveSyncPill({ space }: { space: string }) {
  if (!useDriveSync()?.spaces.has(space)) return null;
  return (
    <Suspense fallback={null}>
      <Pill space={space} />
    </Suspense>
  );
}
