'use client';

// A space's Sync Enabled pill (liveworkspace/docs/specs/005-drive/drive.md "A space's Sync Enabled pill"): beside the plan
// pill, for everyone in a space whose Google Drive sync is on, Google Drive's own logo and "Sync Enabled", in the plan
// pill's shape and colours. Its hover card says whose Drive the files are copied to, and it opens the space's Google
// Drive card. It reads the Explorer's Drive state (drive-context.tsx), no request of its own.

import { HoverCard } from '@liveworkspace/ui';
import { useExplorer } from '../explorer/context';
import { driveCardView } from './drive-card-view';
import { useDriveSync } from './drive-context';
import { whoseDrive } from './team-drive-copy';

// Google Drive's product logo, unaltered (Google's brand rules: its own shape and colours, never recoloured or
// redrawn), on its 87.3 × 78 grid.
const DRIVE_LOGO = [
  [
    'm6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z',
    '#0066da',
  ],
  [
    'm43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z',
    '#00ac47',
  ],
  [
    'm73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z',
    '#ea4335',
  ],
  ['m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z', '#00832d'],
  ['m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z', '#2684fc'],
  [
    'm73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z',
    '#ffba00',
  ],
] as const;

export function GoogleDriveLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 87.3 78" aria-hidden className={className}>
      {DRIVE_LOGO.map(([d, fill]) => (
        <path key={fill} d={d} fill={fill} />
      ))}
    </svg>
  );
}

/** The pill, for a space's header; nothing while the space has no sync. */
export function DriveSyncPill({ space }: { space: string }) {
  const sync = useDriveSync()?.spaces.get(space);
  const { navigate, viewerId } = useExplorer();
  if (!sync) return null;
  const words = sync.paused ? 'Sync Paused' : 'Sync Enabled';
  // Paused, nothing is being copied: whose Drive it is still says where the copies are.
  const whose = sync.paused
    ? `Files here were copied to ${whoseDrive(sync.connectedBy)}`
    : `Files here are copied to ${whoseDrive(sync.connectedBy)}`;
  return (
    <HoverCard title={words} description={whose}>
      <button
        type="button"
        data-drive-sync-pill=""
        aria-label={`${words}: Google Drive`}
        onClick={() => navigate(driveCardView(space, viewerId))}
        className="relative touch-target-y inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 transition-colors hover:bg-slate-200/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600 dark:hover:bg-slate-600"
      >
        <GoogleDriveLogo className="size-3 shrink-0" />
        <span className="text-optical-line">{words}</span>
      </button>
    </HoverCard>
  );
}
