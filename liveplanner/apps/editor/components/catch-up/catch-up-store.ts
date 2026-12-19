'use client';

// Catch Up's reads (docs/specs/026-plan/catch-up.md "Performance"; blueprint catch-up.md C4): one per plan and range
// start, kept for CATCH_UP_KEEP_MS, shared by the badge (read as the plan opens) and the tool (which reuses it), so a
// plan open reads its history once.

import { useEffect, useState } from 'react';
import type { CatchUpEntry } from '@liveplanner/items';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { fetchCatchUp } from '@/lib/api/catch-up';
import type { ItemsScope } from '@/lib/api/items';

/** How long a read is kept for the badge and the tool (DEFAULTS D192). */
export const CATCH_UP_KEEP_MS = 60_000;

export type CatchUpRead =
  | { status: 'idle' | 'loading' | 'error' | 'offline' }
  | { status: 'ready'; entries: readonly CatchUpEntry[]; truncated: boolean };

type Held = { at: number; read: Promise<CatchUpRead> };
const held = new Map<string, Held>();

const keyOf = (scope: ItemsScope, since: number) =>
  [scope.ownerId, scope.projectId, scope.tabId ?? '', scope.shareCode ?? '', since].join('|');

/** The read for `since`, from the kept one while it is fresh. A failure is not kept. */
export function readCatchUp(
  scope: ItemsScope,
  since: number,
  now = Date.now(),
): Promise<CatchUpRead> {
  const key = keyOf(scope, since);
  const kept = held.get(key);
  if (kept && now - kept.at < CATCH_UP_KEEP_MS) return kept.read;
  const read = fetchCatchUp(scope, since).then(
    (answer): CatchUpRead =>
      answer === 'offline'
        ? { status: 'offline' }
        : { status: 'ready', entries: answer.entries, truncated: answer.truncated },
    (error: unknown): CatchUpRead => {
      debugLog('[items] catch-up.failed', { error: String(error) });
      held.delete(key);
      return { status: 'error' };
    },
  );
  held.set(key, { at: now, read });
  return read;
}

/** Forgets every kept read (a test's fresh start). */
export function forgetCatchUpReads(): void {
  held.clear();
}

/** The read for `since` (null: none asked), with Try Again. */
export function useCatchUpRead(
  scope: ItemsScope | null | undefined,
  since: number | null,
): CatchUpRead & { retry: () => void } {
  const [state, setState] = useState<{ key: string; read: CatchUpRead } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = scope && since !== null ? keyOf(scope, since) : null;
  useEffect(() => {
    if (!scope || since === null) return;
    let live = true;
    const k = keyOf(scope, since);
    void readCatchUp(scope, since).then((read) => {
      if (live) setState({ key: k, read });
    });
    return () => {
      live = false;
    };
  }, [scope, since, attempt]);
  const retry = () => setAttempt((n) => n + 1);
  if (!key) return { status: 'idle', retry };
  if (!state || state.key !== key) return { status: 'loading', retry };
  return { ...state.read, retry };
}
