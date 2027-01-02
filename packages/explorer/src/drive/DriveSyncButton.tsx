'use client';

// Google Drive's sync icon in the Explorer's bottom bar (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync
// indicator"): left of Settings, for whoever runs a space with a sync, the marks' cloud saying where those spaces' syncs
// stand together (the check, the slowly turning ring, a red cloud when something needs seeing to, or the plain cloud
// while an admin has paused them). Pressed, it opens a popover above it (a sheet on a phone): what is on its way and what
// changed, when the next sync runs, Sync Now and Google Drive Settings, the space's card. It reads the Explorer's one
// Drive state (drive-context.tsx) and asks nothing of its own.

import { ItemMark } from '../files/FileSign';
import { isApp } from '@liveworkspace/index-client';
import { useCallback, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useOwnSpaceName } from '@liveworkspace/ui/own-space';
import { ownSpaceId } from './own-space-id';
import { Button, HoverCard, ResponsivePopover } from '@liveworkspace/ui';
import type { DriveMarkState, DrivePendingChange } from '@liveworkspace/drive';
import { relativeSince, useNow } from '../time';
import { useOptionalExplorer } from '../explorer/context';
import { DriveCloud } from './DriveMarkView';
import { useTeams } from '../teams/context';
import { spaceTabOfView } from '../explorer/space-tabs/space';
import type { ExplorerView } from '../views';
import { driveCardView } from './drive-card-view';
import { useDriveSync } from './drive-context';
import { runsOf } from './sync-state';
import type { DriveMarks } from './useDriveMarks';
import {
  canSyncNow,
  needsAdmin,
  pendingCount,
  pendingRows,
  syncPhase,
  syncTimes,
  type DrivePendingRow,
  type DriveSyncPhase,
  type DriveTimes,
  type DriveTrouble,
} from './sync-summary';

const CLOUD_OF: Record<DriveSyncPhase, DriveMarkState | 'paused'> = {
  synced: 'synced',
  waiting: 'waiting',
  syncing: 'syncing',
  paused: 'paused',
  attention: 'failed',
};

export const CHANGE_WORDS: Record<DrivePendingChange, string> = {
  new: 'New',
  saved: 'Saved',
  renamed: 'Renamed',
  moved: 'Moved',
  trashed: 'In the Trash',
};

const changes = (n: number) => (n === 1 ? '1 change' : `${n} changes`);

const ATTENTION: Record<DriveTrouble, { title: string; detail: string }> = {
  revoked: {
    title: 'Google Drive needs reconnecting',
    detail: 'Reconnect in Google Drive Settings',
  },
  admin_left: { title: 'Google Drive sync is paused', detail: 'Another admin can connect theirs' },
  plan: { title: 'Google Drive sync is paused', detail: 'The space needs Pro to sync' },
  admin: { title: 'Google Drive sync is paused', detail: 'Resume in Google Drive Settings' },
  error: { title: 'Can’t reach Google Drive', detail: 'Trying again automatically' },
  failed: { title: 'Some changes couldn’t sync', detail: 'Trying again automatically' },
};

/** The icon's name and hover card: what it is, and the detail. */
export function syncWords(
  phase: DriveSyncPhase,
  trouble: DriveTrouble | null,
  times: DriveTimes,
  count: number,
  now: number,
): { title: string; detail: string } {
  switch (phase) {
    case 'attention':
      return ATTENTION[trouble ?? 'failed'];
    case 'paused':
      return ATTENTION.admin;
    case 'syncing':
      return { title: 'Syncing…', detail: count > 0 ? changes(count) : 'Google Drive' };
    case 'waiting':
      return { title: 'Waiting to sync', detail: changes(count) };
    case 'synced':
      return {
        title: 'Synced to Google Drive',
        detail:
          times.lastSyncedAt !== null && now > 0
            ? `Last synced ${relativeSince(times.lastSyncedAt, now)}`
            : 'Up to date',
      };
  }
}

/** When, for the panel: running now, the next pass, or the last. */
export function whenWords(times: DriveTimes, now: number): string | null {
  if (times.syncing) return 'Syncing now';
  if (times.nextPassAt !== null && now > 0 && times.nextPassAt > now) {
    const secs = Math.ceil((times.nextPassAt - now) / 1000);
    if (secs < 60) return `Next sync in about ${Math.max(5, Math.ceil(secs / 5) * 5)} sec`;
    const mins = Math.round(secs / 60);
    return `Next sync in about ${mins} min`;
  }
  if (times.lastSyncedAt !== null && now > 0)
    return `Last synced ${relativeSince(times.lastSyncedAt, now)}`;
  return null;
}

/** The popover's heading, in the icon's own words: the cause when something needs attention, else what waits. */
export function panelHeading(phase: DriveSyncPhase, title: string, pending: number): string {
  if (phase === 'attention' || phase === 'paused') return title;
  return pending > 0 ? 'Waiting for Google Drive' : 'Google Drive';
}

/** Why a space isn't syncing, in the panel, for what an admin can put right; null for what goes on trying by itself. The
 *  name isolated (FSI … PDI), so a right-to-left one never turns the sentence around. */
export function notSyncingWords(trouble: DriveTrouble, space: string): string | null {
  const nothing = `Nothing in \u2068${space}\u2069 is syncing`;
  switch (trouble) {
    case 'revoked':
      return `${nothing} until Google Drive is reconnected.`;
    case 'admin_left':
      return `${nothing}: whoever connected it is no longer an admin.`;
    case 'plan':
      return `${nothing} until it’s on Pro. Nothing in Drive is deleted.`;
    case 'admin':
      return `${nothing} until an admin resumes it.`;
    default:
      return null;
  }
}

// The panel lists this many, then "and n more".
const LISTED = 50;
// The popover's width from `sm` up.
const PANEL_WIDTH = 320;

/** The bar's sync icon, for whoever runs a space with a sync; `className` is the bar's own control chrome. */
export function DriveSyncButton({ className }: { className: string }) {
  const marks = useDriveSync();
  if (!marks || runsOf(marks).next().done) return null;
  return <SyncButton marks={marks} className={className} />;
}

/** The space on screen, folders included, or null where no one space is. */
function spaceOnScreen(view: ExplorerView, own: string | null): string | null {
  if (view.kind === 'team') return view.id;
  if (view.kind === 'folder') return own;
  const space = spaceTabOfView(view)?.space;
  return !space || 'offline' in space ? null : (space.team ?? own);
}

/** The space whose card Google Drive Settings opens: the one that needs an admin, else the one on screen, else the first. */
function settingsSpaceOf(marks: DriveMarks, shown: string | null): string {
  const needs = needsAdmin(marks);
  if (needs) return needs.space.space;
  return shown && marks.spaces.get(shown)?.run ? shown : [...runsOf(marks)][0]!.space;
}

function SyncButton({ marks, className }: { marks: DriveMarks; className: string }) {
  const now = useNow();
  const explorer = useOptionalExplorer();
  const { teams } = useTeams();
  const seen = useSyncExternalStore(marks.seen.subscribe, marks.seen.snapshot, marks.seen.snapshot);
  const rows = pendingRows(marks, seen);
  const count = pendingCount(marks, rows);
  const phase = syncPhase(marks, count);
  const needs = needsAdmin(marks);
  const times = syncTimes(marks);
  const words = syncWords(phase, needs?.trouble ?? null, times, count, now);
  const ownName = useOwnSpaceName();
  const own = ownSpaceId(explorer?.viewerId ?? null);
  const settingsSpace = settingsSpaceOf(marks, explorer ? spaceOnScreen(explorer.view, own) : null);
  const runs = canSyncNow(marks);
  const reason = notSyncingWords(
    needs?.trouble ?? (phase === 'paused' ? 'admin' : 'failed'),
    settingsSpace === own
      ? ownName
      : (teams.find((t) => t.id === settingsSpace)?.name ?? 'this space'),
  );
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const attach = useCallback((el: HTMLButtonElement | null) => {
    button.current = el;
    setAnchor(el);
  }, []);
  const headingId = useId();
  const reasonId = useId();
  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);
  const syncNow = async () => {
    setChecking(true);
    try {
      await marks.checkNow();
    } finally {
      setChecking(false);
    }
  };
  const openSettings = () => {
    setOpen(false);
    explorer?.navigate(driveCardView(settingsSpace, explorer.viewerId));
  };
  const when = whenWords(times, now);
  const warn = phase === 'attention';
  // "Syncing…" already ends its sentence: no full stop after the ellipsis.
  const name = `Google Drive: ${words.title}${words.title.endsWith('…') ? '' : '.'} ${words.detail}`;
  return (
    <>
      <HoverCard titled title={words.title} description={words.detail} disabled={open}>
        <button
          ref={attach}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={name}
          data-drive-sync={phase}
          onClick={() => setOpen((o) => !o)}
          className={className}
        >
          {/* The whole cloud red when a sync failed (the owner, 2026-12-13); else the bar's own quiet colour. */}
          <span
            aria-hidden
            className={`inline-flex ${warn ? 'text-red-600 dark:text-red-400' : ''}`}
          >
            <DriveCloud state={CLOUD_OF[phase]} size={18} calm />
          </span>
        </button>
      </HoverCard>
      <ResponsivePopover
        open={open}
        onClose={close}
        anchor={anchor}
        titleId={headingId}
        width={PANEL_WIDTH}
        align="end"
        bare
      >
        <section data-drive-sync-panel="" className="flex flex-col">
          <header className="flex flex-col gap-0.5 px-4 pt-3.5 pb-2">
            <h2
              id={headingId}
              className="m-0 text-[13px] font-semibold text-slate-900 dark:text-slate-100"
            >
              {panelHeading(phase, words.title, rows.length)}
            </h2>
            {when ? (
              <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {when}
              </span>
            ) : null}
            {reason ? (
              <p
                id={reasonId}
                data-drive-sync-reason=""
                className="m-0 pt-1 text-[12px] text-slate-600 dark:text-slate-300"
              >
                {reason}
              </p>
            ) : null}
          </header>
          {rows.length > 0 ? (
            <ul className="m-0 max-h-[min(18rem,50dvh)] list-none overflow-y-auto px-2.5 pb-1 [scrollbar-width:thin]">
              {rows.slice(0, LISTED).map((row) => (
                <PendingRow key={row.id} row={row} />
              ))}
              {count > Math.min(rows.length, LISTED) ? (
                <li className="px-1.5 py-1 text-[12px] text-slate-500 dark:text-slate-400">
                  and {count - Math.min(rows.length, LISTED)} more
                </li>
              ) : null}
            </ul>
          ) : reason ? null : (
            <p
              className={`m-0 px-4 pb-2.5 text-[12px] ${
                warn ? 'text-red-700 dark:text-red-300' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {warn ? words.detail : 'Everything is synced.'}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-2.5 dark:border-slate-800">
            <Button
              variant="secondary"
              size="xs"
              busy={checking}
              disabled={!runs}
              aria-describedby={!runs && reason ? reasonId : undefined}
              onClick={() => void syncNow()}
            >
              Sync Now
            </Button>
            <Button variant="ghost" size="xs" onClick={openSettings}>
              Google Drive Settings
            </Button>
          </div>
        </section>
      </ResponsivePopover>
    </>
  );
}

function PendingRow({ row }: { row: DrivePendingRow }) {
  const renderAppLogo = useOptionalExplorer()?.renderAppLogo;
  return (
    <li
      data-drive-pending={row.change}
      className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1.5"
    >
      {renderAppLogo ? (
        <span aria-hidden className="inline-flex size-4 shrink-0 [&_svg]:size-4">
          {isApp(row.app) ? (
            renderAppLogo(row.app)
          ) : (
            <ItemMark item={{ app: row.app, title: row.name }} />
          )}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate text-[13px] text-slate-700 dark:text-slate-200">
        <bdi>{row.name || 'Untitled'}</bdi>
      </span>
      <span
        className={`shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium ${
          row.failed
            ? 'bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/25'
            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
        }`}
      >
        <span className="text-optical-line">
          {row.failed ? 'Couldn’t sync' : CHANGE_WORDS[row.change]}
        </span>
      </span>
    </li>
  );
}
