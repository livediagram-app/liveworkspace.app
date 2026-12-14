'use client';

// The Drive marks themselves (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"), from their own
// chunk: they only draw once the Drive read has answered, so their glyphs stay out of the Explorer's first load (DriveMarks.tsx
// decides which item carries which, and loads this as the first one shows).
import { useEffect, useId, useState } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import type { DriveMarkState } from '@liveworkspace/drive';
import { Glyph } from '../ui/icons';
import type { DriveSeen } from './useDriveMarks';
import type { DriveSeenNote } from './sync-state';

export const DRIVE_MARK_LABEL: Record<DriveMarkState, string> = {
  synced: 'Synced to Google Drive',
  waiting: 'Waiting to sync to Google Drive',
  syncing: 'Syncing to Google Drive…',
  failed: 'Couldn’t sync to Google Drive. Trying again automatically.',
};
const DRIVE_NOTICE_LABEL = 'Moved to a Drive folder liveworkspace can’t see.';

// Lucide's cloud glyphs on their 24-unit grid: cloud-check and cloud-alert split into the cloud, which stays as quiet
// as the metadata beside it, and the symbol on it, which alone takes a colour; and the whole cloud, for the ring.
const CLOUD = {
  synced: 'M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327',
  failed: 'M8.128 16.949A7 7 0 1 1 15.71 8h1.79a1 1 0 0 1 0 9h-1.642',
  whole: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z',
} as const;
const CHECK = 'm17 15-5.5 5.5L9 18';
const ALERT = ['M12 12v4', 'M12 20h.01'] as const;
// The ring on the cloud's lower right, the cloud cut away around it so the two never touch, on any ground.
const RING = { cx: 17.75, cy: 17.75, r: 4.5, gap: 6.5 } as const;
// How much of the ring is lit (of 100): a quarter while it waits for a pass, three quarters while one runs.
const RING_LIT: Record<'waiting' | 'syncing', number> = { waiting: 25, syncing: 72 };

const ACCENT: Record<DriveMarkState, string> = {
  synced: 'text-emerald-600 dark:text-emerald-400',
  waiting: 'text-blue-600 dark:text-blue-400',
  syncing: 'text-blue-600 dark:text-blue-400',
  failed: 'text-red-600 dark:text-red-400',
};

/** The cloud alone, for a mark and the bottom bar's sync icon: the ring turning on it while a change waits (slowly) or
 *  a pass runs (smoothly; slowly too when `calm`, as in the bar), the check (drawn in once when `settling`), or the
 *  alert. Still under reduced motion (explorer.css). */
export function DriveCloud({
  state,
  size = 16,
  settling = false,
  calm = false,
}: {
  state: DriveMarkState;
  size?: number;
  settling?: boolean;
  calm?: boolean;
}) {
  const mask = useId();
  if (state === 'waiting' || state === 'syncing') {
    return (
      <Glyph size={size} units={24}>
        <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={24} height={24}>
          <rect width={24} height={24} fill="white" stroke="none" />
          <circle cx={RING.cx} cy={RING.cy} r={RING.gap} fill="black" stroke="none" />
        </mask>
        <path d={CLOUD.whole} mask={`url(#${mask})`} />
        <g
          className={`lw-drive-ring ${ACCENT[state]}`}
          // A touch finer than the cloud's line, so the small ring reads as a ring and not a dot.
          strokeWidth={2}
          data-pace={state === 'waiting' || calm ? 'slow' : 'quick'}
        >
          <circle cx={RING.cx} cy={RING.cy} r={RING.r} opacity={0.25} />
          <circle
            cx={RING.cx}
            cy={RING.cy}
            r={RING.r}
            pathLength={100}
            strokeDasharray={`${RING_LIT[state]} 100`}
          />
        </g>
      </Glyph>
    );
  }
  return (
    <Glyph size={size} units={24}>
      <path d={CLOUD[state]} />
      <g className={ACCENT[state]}>
        {state === 'synced' ? (
          <path d={CHECK} pathLength={1} className={settling ? 'lw-drive-check-in' : undefined} />
        ) : (
          ALERT.map((d) => <path key={d} d={d} />)
        )}
      </g>
    </Glyph>
  );
}

/** Whether a mark just settled into synced from waiting or syncing (the check draws in once), as of this render. */
function useSettling(state: DriveMarkState): boolean {
  const [shown, setShown] = useState(state);
  const [settling, setSettling] = useState(false);
  if (shown !== state) {
    setShown(state);
    setSettling(state === 'synced' && (shown === 'waiting' || shown === 'syncing'));
  }
  return settling;
}

export function DriveSyncMark({
  state,
  seen,
  store,
}: {
  state: DriveMarkState;
  seen: DriveSeenNote | null;
  store: DriveSeen | null;
}) {
  const label = DRIVE_MARK_LABEL[state];
  const settling = useSettling(state);
  // An item on its way that the service doesn't list yet: the sync icon's list holds it too.
  useEffect(() => {
    if (seen && store) store.note(seen);
  }, [seen?.id, seen?.updatedAt, seen?.change, seen?.name, store]); // oxlint-disable-line react/exhaustive-deps -- by value
  return (
    <Tooltip label={label}>
      <span
        role="img"
        tabIndex={0}
        aria-label={label}
        data-drive-mark={state}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-slate-400 focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        <DriveCloud state={state} size={16} settling={settling} />
      </span>
    </Tooltip>
  );
}

export function DriveNoticeMark() {
  return (
    <Tooltip label={DRIVE_NOTICE_LABEL}>
      <span
        role="img"
        tabIndex={0}
        aria-label={DRIVE_NOTICE_LABEL}
        data-drive-notice=""
        className="inline-flex shrink-0 items-center rounded-sm text-amber-600 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-amber-400"
      >
        <Glyph size={13} units={24}>
          <rect x={14} y={17} width={8} height={5} rx={1} />
          {FOLDER_LOCK.map((d) => (
            <path key={d} d={d} />
          ))}
        </Glyph>
      </span>
    </Tooltip>
  );
}

// Lucide's folder-lock.
const FOLDER_LOCK = [
  'M10 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v2.5',
  'M20 17v-2a2 2 0 1 0-4 0v2',
] as const;
