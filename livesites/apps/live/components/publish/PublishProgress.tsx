'use client';

// A publish as it runs (docs/specs/040-publishing/publishing.md "The Publish panel" 1): a bar and the steps, each
// ticked as it finishes, every finished step said to a screen reader; then what came of it, a failed check listing
// what to change.
import { Button, lucideGlyph, Spinner } from '@livesites/ui';
import { lucideCheck, lucideCircleAlert } from '@liveworkspace/icons/lucide';
import type { PublishProblem } from '@livesites/api-schema/publish';
import type { PublishRun } from './publish-store';
import { ERROR_WORDS, problemWords, STEP_RUNNING, stepDoneWords } from './publish-words';

const CheckIcon = lucideGlyph(lucideCheck, 14);
const AlertIcon = lucideGlyph(lucideCircleAlert, 16);

export function PublishProgress({
  run,
  liveUrl,
  onRetry,
  onDismiss,
  showMe,
}: {
  run: PublishRun;
  liveUrl: string | null;
  onRetry: () => void;
  onDismiss: () => void;
  /** Selects a problem's element on the canvas; null when the site has no such element now. */
  showMe?: ((problem: PublishProblem) => (() => void) | null) | undefined;
}) {
  const finished = run.steps.filter((s) => s.done);
  if (run.outcome === 'failed' && run.failure) {
    return (
      <Failure
        message={run.failure.message || ERROR_WORDS[run.failure.error]}
        problems={run.failure.problems}
        showMe={showMe}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />
    );
  }
  const heading = run.outcome === 'done' ? 'Published' : 'Publishing';
  return (
    <div
      data-publish-progress=""
      className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-slate-900 dark:text-slate-100">{heading}</span>
        {run.outcome === 'done' && liveUrl ? (
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Open Site
          </a>
        ) : (
          <span className="text-sm text-slate-500 tabular-nums dark:text-slate-400">
            {run.percent}%
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="Publishing"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={run.percent}
        className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        <span
          className={`block h-full rounded-full transition-[width] duration-200 ease-out motion-reduce:transition-none ${
            run.outcome === 'done' ? 'bg-emerald-500' : 'bg-brand-600 dark:bg-brand-400'
          }`}
          style={{ width: `${run.percent}%` }}
        />
      </div>
      <ul className="flex flex-col gap-1.5 text-sm text-slate-700 dark:text-slate-200">
        {run.steps.map((s) => (
          <li key={s.step} className="flex items-start gap-2">
            {s.done ? (
              <span className="mt-0.5 text-emerald-600 dark:text-emerald-400">
                <CheckIcon aria-hidden />
              </span>
            ) : (
              <span className="mt-0.5 text-brand-700 dark:text-brand-300">
                <Spinner size={14} />
              </span>
            )}
            <span>{s.done ? stepDoneWords(s.step, s.detail) : STEP_RUNNING[s.step]}</span>
          </li>
        ))}
      </ul>
      {run.outcome === 'done' && run.warnings.length > 0 ? (
        <div className="border-t border-slate-200 pt-2.5 dark:border-slate-700">
          <p className="mb-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            Worth a look
          </p>
          <ul className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            {run.warnings.slice(0, 6).map((w, i) => (
              <li key={`${w.code}-${i}`}>{problemWords(w)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {/* Each finished step, said once; the bar's value is read on focus. */}
      <p aria-live="polite" className="sr-only">
        {run.outcome === 'done'
          ? 'Published. The site is live.'
          : finished.length > 0
            ? stepDoneWords(finished.at(-1)!.step, finished.at(-1)!.detail)
            : ''}
      </p>
    </div>
  );
}

function Failure({
  message,
  problems,
  showMe,
  onRetry,
  onDismiss,
}: {
  message: string;
  problems: PublishProblem[];
  showMe?: ((problem: PublishProblem) => (() => void) | null) | undefined;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const blocking = problems.filter((p) => p.blocking);
  return (
    <div
      role="alert"
      data-publish-failed=""
      className="flex flex-col gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 dark:border-red-900/60 dark:bg-red-950/40"
    >
      <div className="flex items-start gap-2 text-red-800 dark:text-red-200">
        <span className="mt-0.5 shrink-0">
          <AlertIcon aria-hidden />
        </span>
        <p className="font-medium">{message}</p>
      </div>
      {blocking.length > 0 ? (
        <ul className="flex list-disc flex-col gap-1 pl-9 text-sm text-red-900 dark:text-red-100">
          {blocking.slice(0, 12).map((p, i) => {
            const show = showMe?.(p) ?? null;
            return (
              <li key={`${p.code}-${i}`}>
                {problemWords(p)}
                {show ? (
                  <>
                    {' '}
                    <button
                      type="button"
                      onClick={show}
                      className="cursor-pointer font-semibold underline underline-offset-2 hover:no-underline"
                    >
                      Show Me
                    </button>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className="text-sm text-red-800 dark:text-red-200">Nothing changed on the live site.</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={onRetry}>
          Try Again
        </Button>
        <Button size="sm" variant="secondary" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
