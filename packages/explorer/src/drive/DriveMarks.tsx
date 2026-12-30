'use client';

// The Explorer's Google Drive marks (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"):
// beside an item's Updated time, a small cloud saying where it stands with Drive. Every item of a space whose sync the
// person runs carries the cloud from the moment it exists, from the service's marks joined with what the Explorer holds
// (sync-state.ts). The glyphs load as the first mark shows (DriveMarkView.tsx): a mark only draws once the Drive read has
// answered, so they stay out of the Explorer's first load. The reconnect notice is DriveReconnectBanner.tsx.
import { lazy, Suspense } from 'react';
import type { RenderItemMark } from '../types';
import type { DriveMarks } from './useDriveMarks';
import { itemDriveState, type DriveSyncState } from './sync-state';

const DriveSyncMark = lazy(() =>
  import('./DriveMarkView').then((m) => ({ default: m.DriveSyncMark })),
);

/** The host's own marks with Drive's cloud after them, beside the time. */
export function withDriveMarks(
  host: RenderItemMark | undefined,
  marks: DriveSyncState & Partial<Pick<DriveMarks, 'seen'>>,
): RenderItemMark | undefined {
  if (marks.spaces.size === 0) return host;
  return (item, at) => {
    const own = host?.(item, at) ?? null;
    const shown = at === 'time' ? itemDriveState(item, marks) : null;
    if (!shown) return own;
    const drive = (
      <Suspense fallback={null}>
        <DriveSyncMark state={shown.state} seen={shown.seen} store={marks.seen ?? null} />
      </Suspense>
    );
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
