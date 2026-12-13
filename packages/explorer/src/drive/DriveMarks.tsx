'use client';

// The Explorer's Google Drive marks (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"): beside an
// item's Updated time, a small cloud saying where it stands with Drive; beside its name, the unseen-folder mark when its file sits in a
// Drive folder liveworkspace can't see (that mark instead of the cloud). Every own item Drive will mirror carries the
// cloud from the moment it exists, from the service's marks joined with what the Explorer holds (sync-state.ts); team
// and shared items carry none. And, while Google refuses the stored grant, a quiet banner with Reconnect.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import { ToastCard, ToastNotice } from '@liveworkspace/ui/toast';
import { driveConnectUrl, withCloudSyncOpen } from '@liveworkspace/drive/client';
import type { DriveMarkState } from '@liveworkspace/drive';
import type { RenderItemMark } from '../types';
import { Glyph } from '../ui/icons';
import type { DriveMarks, DriveSeen } from './useDriveMarks';
import { itemDriveState, type DriveSeenNote } from './sync-state';
import { useBrowserValue } from '../ui/useChanged';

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
  failed: 'text-amber-600 dark:text-amber-400',
};

/** The cloud alone, for a mark and the sidebar's sync row: the ring turning on it while a change waits (slowly) or a
 *  pass runs (smoothly), the check (drawn in once when `settling`), or the alert. Still under reduced motion
 *  (explorer.css). */
export function DriveCloud({
  state,
  size = 16,
  settling = false,
}: {
  state: DriveMarkState;
  size?: number;
  settling?: boolean;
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
          data-pace={state === 'waiting' ? 'slow' : 'quick'}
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

function DriveSyncMark({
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
  // An item on its way that the service doesn't list yet: the sidebar's list holds it too.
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

function DriveNoticeMark() {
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
      if (marks.byId.get(item.id)?.notice) drive = <DriveNoticeMark />;
    } else {
      const shown = itemDriveState(item, sync, viewerId);
      if (shown)
        drive = <DriveSyncMark state={shown.state} seen={shown.seen} store={marks.seen ?? null} />;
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
  status: null,
  syncing: false,
  nextPassAt: null,
  lastSyncedAt: null,
  pending: [],
  pendingTotal: 0,
} as const;

// Closed for this browser tab's session: the connection still needs reconnecting, and Cloud Sync still says so.
const DISMISS_KEY = 'liveworkspace:drive-reconnect-banner-dismissed';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** The quiet banner while Google refuses the stored grant (liveworkspace/docs/specs/005-drive/drive.md "Tokens"): bottom-left,
 *  dismissible for the session. Nothing is deleted meanwhile. */
export function DriveReconnectBanner({
  workspaceOrigin,
  settingsParam = 'profile',
}: {
  workspaceOrigin: string;
  // How this page's Settings deep link names Account > Profile, to come back with Cloud Sync open.
  settingsParam?: string;
}) {
  // Read after the first paint, so a prerendered page and the browser agree.
  const stored = useBrowserValue(readDismissed, true);
  const [closed, setDismissed] = useState(false);
  if (stored || closed) return null;
  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // A convenience only.
    }
    setDismissed(true);
  };
  // A notice in the toast stack, bottom centre, where every toast sits (toasts.md "One place for everything that pops
  // up"), not a card of its own in the corner.
  return (
    <ToastNotice hold={false}>
      <ToastCard
        tone="warning"
        data-drive-reconnect=""
        message="Google Drive sync is paused."
        actions={[
          {
            label: 'Reconnect',
            // Drawn only after the first paint (dismissed until then), so the page's own address is known here.
            href: driveConnectUrl(
              workspaceOrigin,
              withCloudSyncOpen(window.location.href, settingsParam),
            ),
            primary: true,
          },
        ]}
        onClose={dismiss}
      />
    </ToastNotice>
  );
}
