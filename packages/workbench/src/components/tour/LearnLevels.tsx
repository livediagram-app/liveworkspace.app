'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { buttonClassName, lucideGlyph } from '@liveworkspace/ui';
import { lucideCheck, lucidePlay } from '@liveworkspace/icons/lucide';
import { actionWord, lessonState, metaLine, type LevelSummary } from './learn-model';
import type { LearnEntry, LearnLevel } from './learn-store';

// Learn's progress pieces (liveworkspace/docs/specs/011-workbench/learn.md): the overall ring in the header, the levels
// as a tab list (a rail on a desktop, a three-way switch on a phone), and the up-next lesson (the rail's foot, a
// phone's pinned bar). The ring and the bars fill from zero once as Learn opens; Reduce Motion skips the fill.

const TickGlyph = lucideGlyph(lucideCheck, 12);
const PlayGlyph = lucideGlyph(lucidePlay, 11);

/** False for the first frame, then true: what a fill animates from. */
function useFilled(): boolean {
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return filled;
}

const share = (done: number, total: number) => (total > 0 ? done / total : 0);
const FILL =
  'transition-[width,stroke-dashoffset] duration-long ease-out motion-reduce:transition-none';

const RING_R = 15;
const RING_C = 2 * Math.PI * RING_R;

export function LearnRing({ done, total }: { done: number; total: number }) {
  const filled = useFilled();
  const complete = total > 0 && done === total;
  const offset = RING_C * (1 - (filled ? share(done, total) : 0));
  return (
    <div
      role="progressbar"
      aria-label="Lessons done"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${total} lessons done`}
      data-learn-ring=""
      className="hidden items-center gap-2.5 pr-1 sm:flex"
    >
      <svg
        width="38"
        height="38"
        viewBox="0 0 38 38"
        aria-hidden
        focusable="false"
        className="-rotate-90"
      >
        <circle
          cx="19"
          cy="19"
          r={RING_R}
          fill="none"
          strokeWidth="4"
          className="stroke-[var(--hero-line)]"
        />
        <circle
          cx="19"
          cy="19"
          r={RING_R}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={offset}
          className={`${FILL} ${complete ? 'stroke-emerald-500 dark:stroke-emerald-400' : 'stroke-[var(--hero-accent)]'}`}
        />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className="text-[14px] font-semibold tabular-nums text-[var(--hero-ink)]">
          {done} of {total}
        </span>
        <span className="text-[12px] text-[var(--hero-muted)]">lessons done</span>
      </span>
    </div>
  );
}

function Bar({ done, total, className = '' }: { done: number; total: number; className?: string }) {
  const filled = useFilled();
  const complete = total > 0 && done === total;
  return (
    <span
      aria-hidden
      className={`block h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 ${className}`}
    >
      <span
        className={`block h-full rounded-full ${FILL} ${
          complete ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-brand-600 dark:bg-brand-400'
        }`}
        style={{ width: `${Math.round((filled ? share(done, total) : 0) * 100)}%` }}
      />
    </span>
  );
}

export const levelTabId = (base: string, level: LearnLevel) => `${base}-tab-${level}`;

// The tab pattern's keys: the arrows along the list move to the next level with lessons, and choose it.
function onTabKey(
  e: KeyboardEvent<HTMLElement>,
  summaries: readonly LevelSummary[],
  current: LearnLevel,
  onChoose: (level: LearnLevel) => void,
  vertical: boolean,
  idBase: string,
) {
  const back = vertical ? 'ArrowUp' : 'ArrowLeft';
  const on = vertical ? 'ArrowDown' : 'ArrowRight';
  if (e.key !== back && e.key !== on) return;
  e.preventDefault();
  e.stopPropagation();
  const usable = summaries.filter((s) => s.total > 0);
  const at = usable.findIndex((s) => s.level === current);
  const next = usable[at + (e.key === on ? 1 : -1)];
  if (!next) return;
  onChoose(next.level);
  e.currentTarget.ownerDocument.getElementById(levelTabId(idBase, next.level))?.focus();
}

const countWords = (s: LevelSummary) =>
  s.total === 0 ? 'No lessons yet' : `${s.done} of ${s.total} done`;

/** The desktop rail's levels. */
export function LevelRail({
  summaries,
  level,
  onChoose,
  idBase,
  panelId,
}: {
  summaries: readonly LevelSummary[];
  level: LearnLevel;
  onChoose: (level: LearnLevel) => void;
  idBase: string;
  panelId: string;
}) {
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label="Levels"
      className="flex flex-col gap-1"
    >
      {summaries.map((s, i) => {
        const on = s.level === level;
        const empty = s.total === 0;
        return (
          <button
            key={s.level}
            type="button"
            role="tab"
            id={levelTabId(idBase, s.level)}
            aria-selected={on}
            aria-controls={panelId}
            aria-disabled={empty || undefined}
            tabIndex={on ? 0 : -1}
            data-learn-level={s.level}
            onClick={() => !empty && onChoose(s.level)}
            onKeyDown={(e) => onTabKey(e, summaries, level, onChoose, true, idBase)}
            className={`group flex w-full flex-col gap-2 rounded-lg border px-2.5 py-2 text-left outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 ${
              on
                ? 'border-slate-200 bg-white shadow-sm dark:border-slate-600 dark:bg-slate-800'
                : empty
                  ? 'cursor-default border-transparent'
                  : 'cursor-pointer border-transparent hover:bg-white/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span
                aria-hidden
                className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                  s.complete
                    ? 'bg-emerald-500 text-white dark:bg-emerald-500'
                    : on
                      ? 'bg-brand-700 text-white dark:bg-brand-500'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {s.complete ? <TickGlyph /> : <span className="text-optical-centre">{i + 1}</span>}
              </span>
              <span className="flex min-w-0 flex-col">
                <span
                  className={`text-[13px] font-semibold leading-tight ${
                    empty ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {s.name}
                </span>
                <span className="text-[12px] tabular-nums leading-tight text-slate-600 dark:text-slate-300">
                  {countWords(s)}
                </span>
              </span>
            </span>
            {empty ? null : <Bar done={s.done} total={s.total} className="ml-[1.875rem]" />}
          </button>
        );
      })}
    </div>
  );
}

/** A phone's three-way level switch, a thin bar under each name. */
export function LevelSwitch({
  summaries,
  level,
  onChoose,
  idBase,
  panelId,
}: {
  summaries: readonly LevelSummary[];
  level: LearnLevel;
  onChoose: (level: LearnLevel) => void;
  idBase: string;
  panelId: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Levels"
      className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
    >
      {summaries.map((s) => {
        const on = s.level === level;
        const empty = s.total === 0;
        return (
          <button
            key={s.level}
            type="button"
            role="tab"
            id={levelTabId(idBase, s.level)}
            aria-selected={on}
            aria-controls={panelId}
            aria-disabled={empty || undefined}
            aria-label={`${s.name}, ${countWords(s)}`}
            tabIndex={on ? 0 : -1}
            data-learn-level={s.level}
            onClick={() => !empty && onChoose(s.level)}
            onKeyDown={(e) => onTabKey(e, summaries, level, onChoose, false, idBase)}
            className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-1.5 rounded-md px-1 text-[13px] font-medium outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 ${
              on
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : empty
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {s.name}
            <Bar done={s.done} total={s.total} className="w-10" />
          </button>
        );
      })}
    </div>
  );
}

/** What heads the up-next lesson: where they left off, where to start, or what's next. */
export function upNextEyebrow(lesson: LearnEntry, anyDone: boolean): string {
  if (lessonState(lesson) === 'in-progress') return 'Pick Up Where You Left Off';
  return anyDone ? 'Up Next' : 'Start Here';
}

function upNextMeta(lesson: LearnEntry, length: string | undefined): string {
  if (lesson.progress) return lesson.progress.label;
  return metaLine(lesson, length);
}

function UpNextButton({
  lesson,
  onStart,
  className = '',
}: {
  lesson: LearnEntry;
  onStart: (key: string) => void;
  className?: string;
}) {
  const word = actionWord(lesson);
  return (
    <button
      type="button"
      data-learn-up-next-start=""
      aria-label={`${word}: ${lesson.title}`}
      onClick={() => onStart(lesson.key)}
      className={`${buttonClassName({ variant: 'primary', size: 'sm' })} gap-1.5 ${className}`}
    >
      <PlayGlyph />
      {word}
    </button>
  );
}

/** The rail's foot. */
export function UpNextBlock({
  lesson,
  length,
  anyDone,
  onStart,
}: {
  lesson: LearnEntry;
  length: string | undefined;
  anyDone: boolean;
  onStart: (key: string) => void;
}) {
  return (
    <div
      data-learn-up-next-block=""
      className="flex flex-col gap-1 border-t border-slate-200 pt-3 dark:border-slate-700"
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
        {upNextEyebrow(lesson, anyDone)}
      </p>
      <p className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-white">
        {lesson.title}
      </p>
      <p className="text-[12px] tabular-nums text-slate-600 dark:text-slate-300">
        {upNextMeta(lesson, length)}
      </p>
      <UpNextButton lesson={lesson} onStart={onStart} className="mt-1.5 self-start" />
    </div>
  );
}

/** A phone's bar pinned at the sheet's foot. */
export function UpNextBar({
  lesson,
  length,
  onStart,
}: {
  lesson: LearnEntry;
  length: string | undefined;
  onStart: (key: string) => void;
}) {
  return (
    <div
      data-learn-up-next-block=""
      className="flex shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          Up Next
        </p>
        <p className="truncate text-[13px] text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">{lesson.title}</span>
          {' · '}
          <span className="tabular-nums">{upNextMeta(lesson, length)}</span>
        </p>
      </div>
      <UpNextButton lesson={lesson} onStart={onStart} className="min-h-11 shrink-0 px-4" />
    </div>
  );
}
