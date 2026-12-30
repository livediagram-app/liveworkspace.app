'use client';

// Google Drive's sync icon in the Explorer's bottom bar (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync
// indicator"): left of Settings, for a connected person only, the marks' cloud saying where their whole mirror stands
// (the check, the slowly turning ring, or a red cloud when something failed). Pressed, it opens a popover above it (a
// sheet on a phone): what is on its way and what changed, when the next sync runs, Sync Now and Cloud Sync Settings.
// It reads the Explorer's one Drive state (drive-context.tsx) and asks nothing of its own.

import { useCallback, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Button, HoverCard, ResponsivePopover } from '@liveworkspace/ui';
import type { DriveMarkState, DrivePendingChange } from '@liveworkspace/drive';
import { relativeSince, useNow } from '../time';
import { useOptionalExplorer } from '../explorer/context';
import { DriveCloud } from './DriveMarkView';
import { useDriveSync } from './drive-context';
import { cloudSyncOpener } from './open-cloud-sync';
import type { DriveSyncState } from './sync-state';
import {
  pendingCount,
  pendingRows,
  syncPhase,
  type DrivePendingRow,
  type DriveSyncPhase,
} from './sync-summary';

const CLOUD_OF: Record<DriveSyncPhase, DriveMarkState> = {
  synced: 'synced',
  waiting: 'waiting',
  syncing: 'syncing',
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

/** The icon's name and hover card: what it is, and the detail. */
export function syncWords(
  phase: DriveSyncPhase,
  sync: DriveSyncState,
  count: number,
  now: number,
): { title: string; detail: string } {
  switch (phase) {
    case 'attention':
      if (sync.paused)
        return { title: 'Google Drive sync is paused', detail: 'My Work needs Pro to sync' };
      if (sync.needsReconnect)
        return { title: 'Google Drive needs reconnecting', detail: 'Reconnect in Cloud Sync' };
      if (sync.status === 'error')
        return { title: 'Can’t reach Google Drive', detail: 'Trying again automatically' };
      return { title: 'Some changes couldn’t sync', detail: 'Trying again automatically' };
    case 'syncing':
      return { title: 'Syncing…', detail: count > 0 ? changes(count) : 'Google Drive' };
    case 'waiting':
      return { title: 'Waiting to sync', detail: changes(count) };
    case 'synced':
      return {
        title: 'Synced to Google Drive',
        detail:
          sync.lastSyncedAt !== null && now > 0
            ? `Last synced ${relativeSince(sync.lastSyncedAt, now)}`
            : 'Up to date',
      };
  }
}

/** When, for the panel: running now, the next pass, or the last. */
export function whenWords(sync: DriveSyncState, now: number): string | null {
  if (sync.syncing) return 'Syncing now';
  if (sync.nextPassAt !== null && now > 0 && sync.nextPassAt > now) {
    const secs = Math.ceil((sync.nextPassAt - now) / 1000);
    if (secs < 60) return `Next sync in about ${Math.max(5, Math.ceil(secs / 5) * 5)} sec`;
    const mins = Math.round(secs / 60);
    return `Next sync in about ${mins} min`;
  }
  if (sync.lastSyncedAt !== null && now > 0)
    return `Last synced ${relativeSince(sync.lastSyncedAt, now)}`;
  return null;
}

/** The popover's heading, in the icon's own words: the cause when something needs attention, else what waits. */
export function panelHeading(phase: DriveSyncPhase, title: string, pending: number): string {
  if (phase === 'attention') return title;
  return pending > 0 ? 'Waiting for Google Drive' : 'Google Drive';
}

/** Why Sync Now is disabled while Drive needs reconnecting. */
export const SYNC_NOW_OFF = 'Sync Now is off until Google Drive is reconnected.';
/** Why it is disabled on Free. */
export const SYNC_NOW_PAUSED =
  'Sync Now is off until My Work is on Pro. Nothing in Drive is deleted.';

// The panel lists this many, then "and n more".
const LISTED = 50;
// The popover's width from `sm` up.
const PANEL_WIDTH = 320;

/** The bar's sync icon, while Drive is connected; `className` is the bar's own control chrome. */
export function DriveSyncButton({ className }: { className: string }) {
  const drive = useDriveSync();
  if (!drive) return null;
  return <SyncButton {...drive} className={className} />;
}

function SyncButton({
  marks,
  openCloudSync,
  className,
}: NonNullable<ReturnType<typeof useDriveSync>> & { className: string }) {
  const now = useNow();
  const seen = useSyncExternalStore(marks.seen.subscribe, marks.seen.snapshot, marks.seen.snapshot);
  const rows = pendingRows(marks, seen);
  const count = pendingCount(marks, rows);
  const phase = syncPhase(marks, count);
  const words = syncWords(phase, marks, count, now);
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
  const when = whenWords(marks, now);
  const warn = phase === 'attention';
  // "Syncing…" already ends its sentence: no full stop after the ellipsis.
  const name = `Google Drive: ${words.title}${words.title.endsWith('…') ? '' : '.'} ${words.detail}`;
  return (
    <>
      <HoverCard title={words.title} description={words.detail} disabled={open}>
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
            {marks.paused || marks.needsReconnect ? (
              <p
                id={reasonId}
                data-drive-sync-reason=""
                className="m-0 pt-1 text-[12px] text-slate-600 dark:text-slate-300"
              >
                {marks.paused ? SYNC_NOW_PAUSED : SYNC_NOW_OFF}{' '}
                <button
                  type="button"
                  onClick={cloudSyncOpener(openCloudSync)}
                  className="font-medium text-slate-900 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-slate-100"
                >
                  {marks.paused ? 'Open Cloud Sync' : 'Reconnect'}
                </button>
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
          ) : marks.paused || marks.needsReconnect ? null : (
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
              disabled={marks.paused || marks.needsReconnect}
              aria-describedby={marks.paused || marks.needsReconnect ? reasonId : undefined}
              onClick={() => void syncNow()}
            >
              Sync Now
            </Button>
            <Button variant="ghost" size="xs" onClick={cloudSyncOpener(openCloudSync)}>
              Cloud Sync Settings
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
          {renderAppLogo(row.app)}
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
