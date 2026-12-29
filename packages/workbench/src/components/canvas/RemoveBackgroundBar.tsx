'use client';

// The Remove Background bar (liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor"): fixed at the foot of the
// screen while a background is removed, where the crop bar sits, the same size at any zoom and on a phone. What is
// happening, a progress bar and Cancel; when a run ends without a cut-out, its sentence and Close. It reads only the
// run's small store, so it is in the editor's first load without the worker or the model.
import { useEffect, useState } from 'react';
import { Button, Portal, safeInset } from '@liveworkspace/ui';
import {
  ONE_AT_A_TIME_SENTENCE,
  dismissRemoveBackground,
  useRemoveBackgroundRun,
} from '../../lib/remove-background/remove-background-store';
import { stageProgress, stageWords } from '../../lib/remove-background/progress';

// How often the finding stage's fill moves while the model runs.
const FINDING_TICK_MS = 250;

export function RemoveBackgroundBar() {
  const stored = useRemoveBackgroundRun();
  // A run shown where it was pressed (livesites' picture card) is that place's, never the bar's.
  const run = stored?.inline ? null : stored;
  const finding = run?.kind === 'running' && run.stage === 'finding' ? run.findingSince : undefined;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (finding === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), FINDING_TICK_MS);
    return () => clearInterval(timer);
  }, [finding]);
  if (!run) return null;
  const running = run.kind === 'running';
  const state = running
    ? {
        stage: run.stage,
        received: run.received,
        total: run.total,
        elapsedMs: finding === undefined ? 0 : Math.max(0, now - finding),
        estimateMs: run.estimateMs,
      }
    : null;
  const percent = state ? Math.round(stageProgress(state) * 100) : 0;
  const words = !running
    ? run.message
    : run.busyNotice
      ? ONE_AT_A_TIME_SENTENCE
      : stageWords(state!);
  return (
    <Portal>
      <div
        role="group"
        aria-label="Remove Background"
        data-remove-background-bar=""
        className="fixed left-1/2 z-[60] flex w-[min(440px,calc(100vw-24px))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/40"
        style={{ bottom: `calc(16px + ${safeInset('bottom')})` }}
        // A press on the bar is the bar's: it never reaches the canvas.
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          dismissRemoveBackground();
        }}
      >
        <div className="min-w-0 flex-1">
          <p
            role="status"
            aria-live="polite"
            className="text-sm font-medium text-slate-800 dark:text-slate-100"
          >
            {words}
          </p>
          {running ? (
            <div
              role="progressbar"
              aria-label="Remove Background progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
            >
              <div
                className="h-full rounded-full bg-brand-600 transition-[width] duration-200 motion-reduce:transition-none dark:bg-brand-400"
                style={{ width: `${percent}%` }}
              />
            </div>
          ) : null}
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0 cursor-pointer"
          onClick={dismissRemoveBackground}
        >
          {running ? 'Cancel' : 'Close'}
        </Button>
      </div>
    </Portal>
  );
}
