'use client';

import { useRef } from 'react';
import { undoBurstEpoch } from '../../lib/undo-bursts';

// Continuous controls (a slider drag, a colour-picker sweep, a held arrow
// key) fire on every tick. Committing each tick would flood the bounded undo
// stack in a single drag, so a burst takes ONE undo step: the first call for a
// key checkpoints, and every call inside the window that follows only
// refreshes the window. Keys are independent, so an opacity drag and a
// fill-colour sweep in parallel stay two separate steps.
//
// 500 ms keeps a fast drag collapsed into one step while two discrete
// clicks 500+ ms apart stay separate steps. An undo or redo closes every
// burst at once (undo-bursts.ts), so the next change is a step of its own.
const BURST_CHECKPOINT_WINDOW_MS = 500;

type OpenBurst = { timer: number; epoch: number };

/** The burst's checkpoint, by key; answers whether this call opened a burst (and so took the step). */
export function useBurstCheckpoint(markCheckpoint: () => void): (key: string) => boolean {
  const windows = useRef<Record<string, OpenBurst | undefined>>({});
  return (key: string) => {
    const epoch = undoBurstEpoch();
    const open = windows.current[key];
    if (open) window.clearTimeout(open.timer);
    const opens = open?.epoch !== epoch;
    if (opens) markCheckpoint();
    const timer = window.setTimeout(() => {
      windows.current[key] = undefined;
    }, BURST_CHECKPOINT_WINDOW_MS);
    windows.current[key] = { timer, epoch };
    return opens;
  };
}
