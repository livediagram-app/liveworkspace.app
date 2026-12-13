'use client';

// The Explorer page's one Drive state (useDriveMarks), for the parts drawn away from the items: the sidebar's sync row
// and My Work's Sync Enabled pill (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync indicator", "My
// Work's Sync Enabled pill"). Null outside the page, and for a guest.

import { createContext, lazy, Suspense, useContext, useMemo, type ReactNode } from 'react';
import { withCloudSyncOpen } from '@liveworkspace/drive/client';
import type { DriveMarks, ExplorerDriveHost } from './useDriveMarks';

export type DriveSyncValue = { marks: DriveMarks; openCloudSync: () => void };

const DriveSyncContext = createContext<DriveSyncValue | null>(null);

/** How the Explorer's own address names Account › Profile for Cloud Sync, when the host has no way of its own. */
const PROFILE_PARAM = 'profile';

/** Settings › Cloud Sync without the host's way: this page's address with Cloud Sync named on it. */
export function openCloudSyncByAddress(): void {
  window.location.assign(withCloudSyncOpen(window.location.href, PROFILE_PARAM));
}

export function DriveSyncProvider({
  host,
  marks,
  children,
}: {
  host: ExplorerDriveHost | null | undefined;
  marks: DriveMarks;
  children: ReactNode;
}) {
  const open = host?.openCloudSync ?? openCloudSyncByAddress;
  const value = useMemo(
    () => (host && marks.on ? { marks, openCloudSync: open } : null),
    [host, marks, open],
  );
  return <DriveSyncContext.Provider value={value}>{children}</DriveSyncContext.Provider>;
}

/** The person's Drive state while they are connected; null otherwise (nothing Drive's shows). */
export function useDriveSync(): DriveSyncValue | null {
  return useContext(DriveSyncContext);
}

// The sidebar's row and My Work's pill, from their own chunks: only someone connected draws them, so their code (the
// row's panel, its words and buttons, the Drive logo) stays out of the Explorer's first load (site.md "Performance and
// limits"). The context says yes first; only then does the chunk load.
const Foot = lazy(() => import('./DriveSyncFoot').then((m) => ({ default: m.DriveSyncFoot })));
const Pill = lazy(() => import('./DriveSyncPill').then((m) => ({ default: m.DriveSyncPill })));

/** The sidebar's sync row, while Drive is connected. */
export function LazyDriveSyncFoot() {
  if (!useDriveSync()) return null;
  return (
    <Suspense fallback={null}>
      <Foot />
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
