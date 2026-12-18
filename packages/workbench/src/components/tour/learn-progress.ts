'use client';

import { useMemo } from 'react';
import {
  readLocalStorageValue,
  useLocalStorageValue,
  writeLocalStorageValue,
} from '../../hooks/ui/useLocalStorageValue';
import type { LearnProgress } from './learn-store';

// How far a lesson left part-way got (liveworkspace/docs/specs/011-workbench/learn.md "Starting a lesson"), kept in this
// browser: a map of `<source>:<lesson id>` to its share and its words. A host records it as a lesson is left early
// and clears it as one finishes; Learn shows the lesson as in progress meanwhile. Done itself stays each app's own
// synced record.

export const LEARN_PROGRESS_KEY = 'liveworkspace:learn-progress';

type ProgressMap = Record<string, LearnProgress>;

const isProgress = (v: unknown): v is LearnProgress =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as LearnProgress).value === 'number' &&
  Number.isFinite((v as LearnProgress).value) &&
  typeof (v as LearnProgress).label === 'string';

/** The stored map, with anything malformed left out. */
export function parseLearnProgress(stored: string | null): ProgressMap {
  if (!stored) return {};
  try {
    const raw: unknown = JSON.parse(stored);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
    const out: ProgressMap = {};
    for (const [key, v] of Object.entries(raw)) {
      if (isProgress(v)) out[key] = { value: Math.min(1, Math.max(0, v.value)), label: v.label };
    }
    return out;
  } catch {
    return {};
  }
}

/** Records how far `key` got, or clears it (null: finished, or offered again). */
export function recordLearnProgress(key: string, progress: LearnProgress | null): void {
  const now = parseLearnProgress(readLocalStorageValue(LEARN_PROGRESS_KEY));
  if (progress === null) {
    if (!(key in now)) return;
    delete now[key];
  } else {
    now[key] = progress;
  }
  writeLocalStorageValue(LEARN_PROGRESS_KEY, JSON.stringify(now));
}

export function useLearnProgress(): ProgressMap {
  const stored = useLocalStorageValue(LEARN_PROGRESS_KEY);
  return useMemo(() => parseLearnProgress(stored), [stored]);
}

/** "6 s of 10 s watched", from milliseconds watched and the replay's length in seconds. */
export function watchedProgress(watchedMs: number, totalSeconds: number): LearnProgress {
  const total = Math.max(1, Math.round(totalSeconds));
  const watched = Math.min(total, Math.max(0, Math.round(watchedMs / 1000)));
  return { value: watched / total, label: `${watched} s of ${total} s watched` };
}

/** "Step 2 of 5", from the step a tour was left on (0-based) and how many it has. */
export function stepProgress(index: number, count: number): LearnProgress {
  const of = Math.max(1, count);
  const at = Math.min(of, Math.max(1, index + 1));
  return { value: (at - 1) / of, label: `Step ${at} of ${of}` };
}
