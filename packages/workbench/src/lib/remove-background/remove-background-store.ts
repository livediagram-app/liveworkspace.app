// The one Remove Background run and what its bar shows (liveworkspace/docs/specs/011-workbench/remove-background.md "In the
// editor"): a small external store, so the hook that runs it and the bar at the foot of the screen agree without a
// prop through the editor. Holds no heavy import: the bar and the menu read it in the first load.
import { useSyncExternalStore } from 'react';
import type { CutoutFailure, CutoutStage } from './protocol';

export type RemoveBackgroundRun =
  | {
      kind: 'running';
      /** The picture's key: an image element's id, or an editor's own key for a picture of another kind. */
      elementId: string;
      /** Shown where it was pressed (livesites' picture card), so the bar leaves it out. */
      inline?: boolean;
      stage: CutoutStage;
      received?: number;
      total?: number;
      /** When the finding stage began (ms, the page's clock), for its estimate. */
      findingSince?: number;
      estimateMs: number;
      /** A second press while this runs: "One background at a time." for a moment. */
      busyNotice?: boolean;
      cancel: () => void;
    }
  | { kind: 'ended'; elementId: string; inline?: boolean; message: string };

let run: RemoveBackgroundRun | null = null;
const listeners = new Set<() => void>();

export function removeBackgroundRun(): RemoveBackgroundRun | null {
  return run;
}

export function setRemoveBackgroundRun(next: RemoveBackgroundRun | null): void {
  run = next;
  for (const l of listeners) l();
}

/** Changes the running run, if it is still `elementId`'s. */
export function updateRunning(
  elementId: string,
  patch: Partial<Extract<RemoveBackgroundRun, { kind: 'running' }>>,
): void {
  if (run?.kind === 'running' && run.elementId === elementId)
    setRemoveBackgroundRun({ ...run, ...patch });
}

/** Closes an ended run's bar; cancels a running one. */
export function dismissRemoveBackground(): void {
  if (run?.kind === 'running') run.cancel();
  setRemoveBackgroundRun(null);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useRemoveBackgroundRun(): RemoveBackgroundRun | null {
  return useSyncExternalStore(subscribe, removeBackgroundRun, () => null);
}

/** The bar's sentence for each way a run can end without a cut-out (the spec's "Failures" table). */
export const CUTOUT_FAILURE_SENTENCE: Record<CutoutFailure, string> = {
  read: "Couldn't read this picture. Try again.",
  download: "Couldn't download the background remover. Check your connection and retry.",
  model: "Couldn't remove the background. Try again.",
  'no-subject': "Couldn't find a subject to keep in this picture.",
  'no-features':
    "This browser can't remove backgrounds. Try a recent Chrome, Edge, Firefox or Safari.",
  'low-memory':
    "This device doesn't have the memory to remove this background. Try it on a computer.",
};

export const PICTURE_CHANGED_SENTENCE = 'The picture changed, so it was left as it is.';
export const ONE_AT_A_TIME_SENTENCE = 'One background at a time. Cancel this one to start another.';
