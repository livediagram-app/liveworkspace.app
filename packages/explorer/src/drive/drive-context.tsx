'use client';

// The Explorer page's one Drive state (useDriveMarks), for the parts drawn away from the items: the bottom bar's sync icon
// and My Work's Sync Enabled pill (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync indicator", "My
// Work's Sync Enabled pill"). Null outside the page, and for a guest.

import { createContext, lazy, Suspense, useContext, useMemo, type ReactNode } from 'react';
import type { DriveMarks, ExplorerDriveHost } from './useDriveMarks';

/** The marks, and the host's way to Settings › Cloud Sync (open-cloud-sync.ts falls back on the address without one). */
export type DriveSyncValue = { marks: DriveMarks; openCloudSync: (() => void) | undefined };

const DriveSyncContext = createContext<DriveSyncValue | null>(null);
// The host's Drive, connected or not: a team's Google Drive card asks it whatever the viewer's own Cloud Sync is.
const DriveHostContext = createContext<ExplorerDriveHost | null>(null);

export function DriveSyncProvider({
  host,
  marks,
  children,
}: {
  host: ExplorerDriveHost | null | undefined;
  marks: DriveMarks;
  children: ReactNode;
}) {
  const value = useMemo(
    () => (host && marks.on ? { marks, openCloudSync: host.openCloudSync } : null),
    [host, marks],
  );
  return (
    <DriveHostContext.Provider value={host ?? null}>
      <DriveSyncContext.Provider value={value}>{children}</DriveSyncContext.Provider>
    </DriveHostContext.Provider>
  );
}

/** The host's Drive (null where it has none), for a team's Google Drive card. */
export function useDriveHost(): ExplorerDriveHost | null {
  return useContext(DriveHostContext);
}

/** The person's Drive state while they are connected; null otherwise (nothing Drive's shows). */
export function useDriveSync(): DriveSyncValue | null {
  return useContext(DriveSyncContext);
}

// The bottom bar's sync icon and My Work's pill, from their own chunks: only someone connected draws them, so their
// code (the icon's popover, its words and buttons, the Drive logo) stays out of the Explorer's first load (site.md
// "Performance and limits"). The context says yes first; only then does the chunk load.
const Sync = lazy(() => import('./DriveSyncButton').then((m) => ({ default: m.DriveSyncButton })));
const Pill = lazy(() => import('./DriveSyncPill').then((m) => ({ default: m.DriveSyncPill })));

/** The bottom bar's sync icon, while Drive is connected; `className` is the bar's control chrome. */
export function LazyDriveSyncButton({ className }: { className: string }) {
  if (!useDriveSync()) return null;
  return (
    <Suspense fallback={null}>
      <Sync className={className} />
    </Suspense>
  );
}

/** My Work's Sync Enabled pill, while Drive is connected. */
export function LazyDriveSyncPill() {
  if (!useDriveSync()) return null;
  return (
    <Suspense fallback={null}>
      <Pill />
    </Suspense>
  );
}
