'use client';
// Remove Background on a picture card (site-editor.md "Right panel", Remove Background): under the card's thumbnail
// row, for a picture of the person's own, an Offline site's or one from a link (never built-in art or a mark).
// **Remove Background** cuts the subject out (the shared run, @liveworkspace/workbench); while it runs the row says
// what is happening with a progress bar and **Cancel**, in place of the button. Done, the picture on the canvas is
// the cut-out at once and the row offers **Restore Background**. A run that ends without one says why, with
// **Dismiss**; a new picture on the card (Replace, Remove, Use a Link) forgets those words. Each state that follows another slides in (motion.md "Rows that come and go"), still under reduced
// motion.
import { useEffect, useRef, useState } from 'react';
import { lucideEraser, lucideUndo2 } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@livesites/ui';
import {
  dismissRemoveBackground,
  ONE_AT_A_TIME_SENTENCE,
  removeBackgroundRun,
  setRemoveBackgroundRun,
  useRemoveBackgroundRun,
} from '@liveworkspace/workbench/lib/remove-background/remove-background-store';
import { stageProgress, stageWords } from '@liveworkspace/workbench/lib/remove-background/progress';

const Eraser = lucideGlyph(lucideEraser, 14);
const Undo = lucideGlyph(lucideUndo2, 14);

// How often the finding stage's fill moves while the model runs (the bar's own pace).
const FINDING_TICK_MS = 250;

const ROW_IN = 'animate-slide-row-in motion-reduce:animate-none';

export function RemoveBackgroundRow({
  runKey,
  src,
  cutOut,
  onRemove,
  onRestore,
}: {
  /** This picture's run in the shared store. */
  runKey: string;
  /** The picture on the card: another one forgets why a run on the last ended. */
  src?: string;
  /** The picture shown is a cut-out: Restore Background in place of Remove Background. */
  cutOut: boolean;
  onRemove: () => void;
  onRestore: () => void;
}) {
  const stored = useRemoveBackgroundRun();
  const run = stored?.elementId === runKey ? stored : null;
  const finding = run?.kind === 'running' && run.stage === 'finding' ? run.findingSince : undefined;
  const idle = cutOut ? 'restore' : 'remove';
  // The button the card opened with is simply there; one that follows a run or a swap slides in.
  const [openedWith] = useState(() => (run ? null : idle));
  const [now, setNow] = useState(() => Date.now());
  const shownSrc = useRef(src);
  useEffect(() => {
    if (shownSrc.current === src) return;
    shownSrc.current = src;
    const last = removeBackgroundRun();
    if (last?.kind === 'ended' && last.elementId === runKey) setRemoveBackgroundRun(null);
  }, [src, runKey]);
  useEffect(() => {
    if (finding === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), FINDING_TICK_MS);
    return () => clearInterval(timer);
  }, [finding]);

  if (run?.kind === 'running') {
    const state = {
      stage: run.stage,
      received: run.received,
      total: run.total,
      elapsedMs: finding === undefined ? 0 : Math.max(0, now - finding),
      estimateMs: run.estimateMs,
    };
    const percent = Math.round(stageProgress(state) * 100);
    return (
      <div
        data-remove-background-row="running"
        className={`mt-2.5 rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-900/5 dark:bg-slate-800/60 dark:ring-white/10 ${ROW_IN}`}
      >
        <div className="flex items-center gap-3">
          <p
            role="status"
            aria-live="polite"
            className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {run.busyNotice ? ONE_AT_A_TIME_SENTENCE : stageWords(state)}
          </p>
          <Button
            variant="ghost"
            size="xs"
            className="-my-1 shrink-0"
            onClick={dismissRemoveBackground}
          >
            Cancel
          </Button>
        </div>
        <div
          role="progressbar"
          aria-label="Remove Background progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-2 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        >
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-200 motion-reduce:transition-none dark:bg-brand-400"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    );
  }

  if (run?.kind === 'ended') {
    return (
      <div
        data-remove-background-row="ended"
        className={`mt-2.5 flex items-center gap-3 rounded-lg bg-amber-50 px-3 py-2.5 ring-1 ring-amber-900/10 dark:bg-amber-950/40 dark:ring-amber-200/10 ${ROW_IN}`}
      >
        <p
          role="alert"
          className="min-w-0 flex-1 text-xs leading-snug text-amber-800 dark:text-amber-200"
        >
          {run.message}
        </p>
        <Button
          variant="ghost"
          size="xs"
          className="-my-1 shrink-0"
          onClick={dismissRemoveBackground}
        >
          Dismiss
        </Button>
      </div>
    );
  }

  return (
    <Button
      key={idle}
      variant="secondary"
      size="xs"
      className={`mt-2.5 w-full${idle === openedWith ? '' : ` ${ROW_IN}`}`}
      onClick={cutOut ? onRestore : onRemove}
    >
      {cutOut ? <Undo /> : <Eraser />}
      {cutOut ? 'Restore Background' : 'Remove Background'}
    </Button>
  );
}
