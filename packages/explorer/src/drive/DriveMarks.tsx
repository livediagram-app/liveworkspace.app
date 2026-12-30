'use client';

// The Explorer's Google Drive marks (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"): beside an
// item's Updated time, a small cloud saying where it stands with Drive; beside its name, the unseen-folder mark when its file sits in a
// Drive folder liveworkspace can't see (that mark instead of the cloud). Every own item Drive will mirror carries the
// cloud from the moment it exists, from the service's marks joined with what the Explorer holds (sync-state.ts); team
// and shared items carry none. The glyphs load as the first mark shows (DriveMarkView.tsx): a mark only draws once
// the Drive read has answered, so they stay out of the Explorer's first load. The reconnect banner is
// DriveReconnectBanner.tsx.
import { lazy, Suspense, type ReactNode } from 'react';
import type { RenderItemMark } from '../types';
import type { DriveMarks } from './useDriveMarks';
import { itemDriveState } from './sync-state';

const DriveSyncMark = lazy(() =>
  import('./DriveMarkView').then((m) => ({ default: m.DriveSyncMark })),
);
const DriveNoticeMark = lazy(() =>
  import('./DriveMarkView').then((m) => ({ default: m.DriveNoticeMark })),
);

/** The host's own marks with Drive's after them: the notice beside the name, else the cloud beside the time. Every own
 *  item Drive will mirror carries the cloud from the moment it exists (sync-state.ts itemDriveState). */
export function withDriveMarks(
  host: RenderItemMark | undefined,
  marks: Pick<DriveMarks, 'on' | 'byId'> & Partial<DriveMarks>,
  viewerId: string | null = null,
): RenderItemMark | undefined {
  if (!marks.on && marks.byId.size === 0) return host;
  const sync = { ...DRIVE_SYNC_DEFAULTS, ...marks };
  return (item, at) => {
    const own = host?.(item, at) ?? null;
    let drive: ReactNode = null;
    if (at === 'title') {
      if (marks.byId.get(item.id)?.notice)
        drive = (
          <Suspense fallback={null}>
            <DriveNoticeMark />
          </Suspense>
        );
    } else {
      const shown = itemDriveState(item, sync, viewerId);
      if (shown)
        drive = (
          <Suspense fallback={null}>
            <DriveSyncMark state={shown.state} seen={shown.seen} store={marks.seen ?? null} />
          </Suspense>
        );
    }
    if (!drive) return own;
    return own ? (
      <>
        {own}
        {drive}
      </>
    ) : (
      drive
    );
  };
}

const DRIVE_SYNC_DEFAULTS = {
  needsReconnect: false,
  paused: false,
  status: null,
  syncing: false,
  nextPassAt: null,
  lastSyncedAt: null,
  pending: [],
  pendingTotal: 0,
} as const;
