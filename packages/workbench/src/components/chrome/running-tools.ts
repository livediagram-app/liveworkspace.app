'use client';

// The tools running for the room now (liveworkspace/docs/specs/004-index/footer-tools-menu.md "A running tool shows
// until it ends"; blueprint FM15): a module store keyed by who published, as the Tools door is, so the pinned bar
// (PinnedToolsStrip), in another tree, can show a running tool the person has not pinned until it ends. Running is
// worked out by each app from its session's shared state, so everyone on the tab gets the same entries.
import { useEffect, useState, useSyncExternalStore } from 'react';

const published = new Map<string, readonly string[]>();
const NONE: readonly string[] = [];
let snapshot: readonly string[] = NONE;
const listeners = new Set<() => void>();

function emit() {
  const next = [...new Set([...published.values()].flat())];
  const same = next.length === snapshot.length && next.every((id, i) => snapshot[i] === id);
  if (same) return;
  snapshot = next.length ? next : NONE;
  for (const l of listeners) l();
}

/** Puts the ids of the tools running now under `key` while the caller is mounted (an empty list clears them). Only a
 *  change in the ids publishes again, so a publisher rendering again notifies nobody. */
export function usePublishRunningTools(key: string, ids: readonly string[]): void {
  const signature = ids.join('\n');
  useEffect(() => {
    if (signature) published.set(key, signature.split('\n'));
    else published.delete(key);
    emit();
    return () => {
      published.delete(key);
      emit();
    };
  }, [key, signature]);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Every tool running now, in the order published. */
export function useRunningToolIds(): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => NONE,
  );
}

/** How long a countdown whose time is up keeps its pulsing 0:00 in the bar before it leaves: long enough for the room to
 *  see time run out (footer-tools-menu.md "When it leaves"). Safe from 0 to 60 000. */
export const TIME_UP_HOLD_MS = 10_000;

/** The timer shape the apps share (livediagram's and liveplanner's `TabTimer`). */
export type RunningTimer = {
  mode: 'countdown' | 'stopwatch';
  running: boolean;
  anchorAt?: number;
  frozenMs?: number;
  durationMs?: number;
};

/** When a timer's running entry leaves (epoch ms), or null while it has no end in sight: a stopwatch, and a countdown
 *  paused with time left, run until someone ends them. A running countdown leaves `TIME_UP_HOLD_MS` after its time is
 *  up; one paused at zero has already gone. */
export function timerLeavesAt(timer: RunningTimer): number | null {
  if (timer.mode !== 'countdown') return null;
  if (timer.running && timer.anchorAt !== undefined) return timer.anchorAt + TIME_UP_HOLD_MS;
  return (timer.frozenMs ?? timer.durationMs ?? 0) > 0 ? null : 0;
}

/** Whether a timer still runs for the bar: re-checked by one timeout at the instant it leaves, never by a tick, so the
 *  caller renders once as time runs out. */
export function useTimerRunning(timer: RunningTimer | null): boolean {
  const leavesAt = timer ? timerLeavesAt(timer) : null;
  const pastNow = (at: number | null) => (at !== null && at <= Date.now() ? at : null);
  // The end this timer was seen past; a timer with another end (extended, started again) is checked afresh as it
  // renders, so one that arrives already over (a late joiner's) never shows for a frame.
  const [goneAt, setGoneAt] = useState<number | null>(() => pastNow(leavesAt));
  const [seen, setSeen] = useState(leavesAt);
  let gone = goneAt;
  if (seen !== leavesAt) {
    gone = pastNow(leavesAt);
    setSeen(leavesAt);
    setGoneAt(gone);
  }
  useEffect(() => {
    if (leavesAt === null) return;
    const wait = leavesAt - Date.now();
    const id = window.setTimeout(() => setGoneAt(leavesAt), Math.max(0, wait));
    return () => window.clearTimeout(id);
  }, [leavesAt]);
  if (!timer) return false;
  return leavesAt === null || gone !== leavesAt;
}

/** What the session tools run from: the tab's timer (the stopwatch too) and whether a vote and a poll run, each null
 *  or false where the mode does not offer that tool. */
export type RunningSessionTools = {
  timer: RunningTimer | null;
  vote: boolean;
  poll?: boolean;
};

/** The session tools' ids (livediagram's and liveplanner's Timer, Vote and Poll) running now. */
export function runningSessionToolIds(timerRunning: boolean, s: RunningSessionTools): string[] {
  return [
    ...(timerRunning ? ['session-timer'] : []),
    ...(s.vote ? ['session-vote'] : []),
    ...(s.poll ? ['session-poll'] : []),
  ];
}

/** Publishes the session tools running now (door key `session-tools`), for each app's `usePublishSessionTools`: null
 *  where the strip offers none (Draw, a tab without one, an embed). */
export function usePublishRunningSessionTools(s: RunningSessionTools | null): void {
  const timerRunning = useTimerRunning(s?.timer ?? null);
  usePublishRunningTools('session-tools', s ? runningSessionToolIds(timerRunning, s) : NONE);
}

/** Test seam: nothing running. */
export function __resetRunningTools(): void {
  published.clear();
  emit();
}
