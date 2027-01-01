'use client';

// A publish as it runs (docs/specs/040-publishing/publishing.md "The Publish panel" 1): a bar and the steps, each
// ticked as it finishes, every finished step said to a screen reader; then what came of it: "Your Site Is Live" with
// its link, Copy Link and Open Site, or a failed check listing what to change.
import { lookUrl } from '@livesites/api-schema/site-visits';
import { Fragment } from 'react';
import { Button, lucideGlyph, Spinner, useCopiedFlash } from '@livesites/ui';
import {
  lucideCheck,
  lucideCircleAlert,
  lucideCircleCheck,
  lucideCopy,
  lucideExternalLink,
} from '@liveworkspace/icons/lucide';
import type { PublishProblem } from '@livesites/api-schema/publish';
import type { PublishRun } from './publish-store';
import { RowButton } from './publish-ui';
import { ERROR_WORDS, problemWords, STEP_RUNNING, stepDoneWords } from './publish-words';

const CheckIcon = lucideGlyph(lucideCheck, 14);
const AlertIcon = lucideGlyph(lucideCircleAlert, 16);
const DoneIcon = lucideGlyph(lucideCircleCheck, 20);
const CopyIcon = lucideGlyph(lucideCopy, 14);
const OpenIcon = lucideGlyph(lucideExternalLink, 14);

/** Warnings shown after a publish before "and 2 more". */
const FIRST_WARNINGS = 3;

export function PublishProgress({
  run,
  liveUrl,
  liveLabel = null,
  onRetry,
  onDismiss,
  showMe,
}: {
  run: PublishRun;
  liveUrl: string | null;
  /** The live address as a person reads it ("livesites.app/live/harbour-and-hearth"). */
  liveLabel?: string | null;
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
  if (run.outcome === 'done')
    return (
      <Published
        liveUrl={liveUrl}
        label={liveLabel}
        warnings={run.warnings}
        onDismiss={onDismiss}
      />
    );
  return (
    <div
      data-publish-progress=""
      className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-slate-900 dark:text-slate-100">Publishing</span>
        <span className="text-sm text-slate-500 tabular-nums dark:text-slate-400">
          {run.percent}%
        </span>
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
          className="block h-full rounded-full bg-brand-600 transition-[width] duration-200 ease-out motion-reduce:transition-none dark:bg-brand-400"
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
      {/* Each finished step, said once; the bar's value is read on focus. */}
      <p aria-live="polite" className="sr-only">
        {finished.length > 0 ? stepDoneWords(finished.at(-1)!.step, finished.at(-1)!.detail) : ''}
      </p>
    </div>
  );
}

/** Once it is live: the primary address as a link, Copy Link and Open Site, and anything worth a look after it. */
function Published({
  liveUrl,
  label: given,
  warnings,
  onDismiss,
}: {
  liveUrl: string | null;
  label: string | null;
  warnings: PublishProblem[];
  onDismiss: () => void;
}) {
  const { copied, flash } = useCopiedFlash();
  const label = given ?? (liveUrl ? liveUrl.replace(/^https?:\/\//, '').replace(/\/$/, '') : null);
  const copy = () => {
    if (!liveUrl) return;
    void navigator.clipboard?.writeText(liveUrl).then(
      () => flash(),
      () => {},
    );
  };
  const more = warnings.length - FIRST_WARNINGS;
  return (
    <div
      data-publish-done=""
      className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/70 dark:bg-emerald-950/30"
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
          <DoneIcon aria-hidden />
        </span>
        <div className="min-w-0 flex-1 leading-snug">
          <p className="font-semibold text-slate-900 dark:text-slate-50">Your Site Is Live</p>
          {liveUrl && label ? (
            <a
              href={lookUrl(liveUrl)}
              target="_blank"
              rel="noopener"
              className="block truncate pt-0.5 text-sm font-medium text-emerald-800 underline-offset-2 hover:underline dark:text-emerald-300"
            >
              {label}
            </a>
          ) : null}
        </div>
        {liveUrl ? (
          <div className="-my-1 -mr-1 flex shrink-0 items-center">
            <RowButton label={copied ? 'Copied' : 'Copy Link'} onClick={copy}>
              {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
            </RowButton>
            <RowButton label="Open Site" href={lookUrl(liveUrl)}>
              <OpenIcon aria-hidden />
            </RowButton>
          </div>
        ) : null}
      </div>
      {warnings.length > 0 ? (
        <div className="border-t border-emerald-200/80 pt-3 dark:border-emerald-900/60">
          <p className="pb-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            Worth a Look
          </p>
          <ul className="flex flex-col gap-1 text-sm text-slate-700 dark:text-slate-300">
            {warnings.slice(0, FIRST_WARNINGS).map((w, i) => (
              <li key={`${w.code}-${i}`}>{problemWords(w)}</li>
            ))}
            {more > 0 ? (
              <li className="text-slate-500 dark:text-slate-400">and {more} more</li>
            ) : null}
          </ul>
        </div>
      ) : null}
      <div>
        <Button size="xs" variant="secondary" onClick={onDismiss}>
          Done
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        Published. The site is live.
      </p>
    </div>
  );
}

/** Show Me beside a problem: one, or one for each page a problem is on. */
export function ShowPlaces({
  problem,
  showMe,
}: {
  problem: PublishProblem;
  showMe?: ((problem: PublishProblem) => (() => void) | null) | undefined;
}) {
  const places = problem.places ?? [{ route: problem.route, nodeId: problem.nodeId }];
  return places.map(({ route, nodeId }) => {
    const show = showMe?.({ ...problem, route, ...(nodeId ? { nodeId } : {}) }) ?? null;
    if (!show) return null;
    return (
      <Fragment key={route ?? ''}>
        {' '}
        <button
          type="button"
          onClick={show}
          className="cursor-pointer font-semibold underline underline-offset-2 hover:no-underline"
        >
          {places.length > 1 ? `Show Me on ${route === '/' ? 'Home' : route}` : 'Show Me'}
        </button>
      </Fragment>
    );
  });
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
  // One problem that is the whole message is said once, with its Show Me beside it.
  const only = blocking.length === 1 && blocking[0]!.message === message ? blocking[0]! : null;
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
        <p className="font-medium">
          {message}
          {only ? <ShowPlaces problem={only} showMe={showMe} /> : null}
        </p>
      </div>
      {blocking.length > 0 && !only ? (
        <ul className="flex list-disc flex-col gap-1 pl-9 text-sm text-red-900 dark:text-red-100">
          {blocking.slice(0, 12).map((p, i) => (
            <li key={`${p.code}-${i}`}>
              {problemWords(p)}
              <ShowPlaces problem={p} showMe={showMe} />
            </li>
          ))}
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
