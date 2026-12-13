'use client';

// The sidebar's Google Drive row (liveworkspace/docs/specs/005-drive/drive.md "The Explorer's sync indicator"): at the
// foot of the sidebar (and of the phone's sections drawer), for a connected person only, the cloud and one line on where
// their whole mirror stands. Pressed, it opens a small panel in place above it: what is on its way and what changed,
// when the next sync runs, Sync Now and Cloud Sync Settings. It reads the Explorer's one Drive state (drive-context.tsx)
// and asks nothing of its own.

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Button, useClickOutside } from '@liveworkspace/ui';
import type { DriveMarkState, DrivePendingChange } from '@liveworkspace/drive';
import { relativeSince, useNow } from '../time';
import { useOptionalExplorer } from '../explorer/context';
import { DriveCloud } from './DriveMarkView';
import { useDriveSync } from './drive-context';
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

/** The row's two lines: what it is, and the detail under it. */
export function syncWords(
  phase: DriveSyncPhase,
  sync: DriveSyncState,
  count: number,
  now: number,
): { title: string; detail: string } {
  switch (phase) {
    case 'attention':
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

// The panel lists this many, then "and n more".
const LISTED = 50;

export function DriveSyncFoot() {
  const drive = useDriveSync();
  if (!drive) return null;
  return <Foot {...drive} />;
}

function Foot({ marks, openCloudSync }: NonNullable<ReturnType<typeof useDriveSync>>) {
  const now = useNow();
  const seen = useSyncExternalStore(marks.seen.subscribe, marks.seen.snapshot, marks.seen.snapshot);
  const rows = pendingRows(marks, seen);
  const count = pendingCount(marks, rows);
  const phase = syncPhase(marks, count);
  const words = syncWords(phase, marks, count, now);
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const headingId = useId();
  useClickOutside(box, () => setOpen(false), open);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    // Only the panel: the phone's drawer around it stays open. The drawer's Escape (useEscape) listens on the
    // document, where the App Router's React root listens too, so stopping the bubble alone doesn't reach it.
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    close();
  };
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
  return (
    <div
      ref={box}
      data-drive-sync-foot={phase}
      onKeyDown={onKeyDown}
      className="sticky bottom-0 mt-3 bg-slate-50 pt-2 pb-1 dark:bg-slate-950"
    >
      {open ? (
        <section
          id={panelId}
          aria-labelledby={headingId}
          data-drive-sync-panel=""
          className="mb-2 flex max-h-[min(22rem,60dvh)] flex-col overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
        >
          <header className="flex flex-col gap-0.5 px-3 pt-3 pb-2">
            <h2
              id={headingId}
              className="m-0 text-[13px] font-semibold text-slate-900 dark:text-slate-100"
            >
              {rows.length > 0 ? 'Waiting for Google Drive' : 'Google Drive'}
            </h2>
            {when ? (
              <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {when}
              </span>
            ) : null}
          </header>
          {rows.length > 0 ? (
            <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto px-1.5 pb-1 [scrollbar-width:thin]">
              {rows.slice(0, LISTED).map((row) => (
                <PendingRow key={row.id} row={row} />
              ))}
              {count > Math.min(rows.length, LISTED) ? (
                <li className="px-1.5 py-1 text-[12px] text-slate-500 dark:text-slate-400">
                  and {count - Math.min(rows.length, LISTED)} more
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="m-0 px-3 pb-2 text-[12px] text-slate-600 dark:text-slate-300">
              {warn ? words.title : 'Everything is synced.'}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-3 py-2.5 dark:border-slate-800">
            <Button
              variant="secondary"
              size="xs"
              busy={checking}
              disabled={marks.needsReconnect}
              onClick={() => void syncNow()}
            >
              Sync Now
            </Button>
            <Button variant="ghost" size="xs" onClick={openCloudSync}>
              Cloud Sync Settings
            </Button>
          </div>
        </section>
      ) : null}
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Google Drive: ${words.title}. ${words.detail}`}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-200/60 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-slate-800/70"
      >
        <span
          aria-hidden
          className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 ${
            warn
              ? 'bg-amber-50 text-amber-600 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-400 dark:ring-amber-400/25'
              : 'bg-white text-slate-500 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'
          }`}
        >
          <DriveCloud state={CLOUD_OF[phase]} size={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={`truncate text-[13px] font-medium ${
              warn ? 'text-amber-700 dark:text-amber-300' : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            {words.title}
          </span>
          <span className="truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            {words.detail}
          </span>
        </span>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className={`size-3.5 shrink-0 text-slate-400 transition-transform motion-reduce:transition-none ${
            open ? '' : 'rotate-180'
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m4 10 4-4 4 4" />
        </svg>
      </button>
    </div>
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
            ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25'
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
