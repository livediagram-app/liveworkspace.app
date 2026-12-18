'use client';

import { buttonClassName, Chip, lucideGlyph } from '@liveworkspace/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import { LengthGlyph, LessonArt } from './learn-art';
import { actionWord, lessonState, metaLine, type LessonState } from './learn-model';
import type { LearnEntry } from './learn-store';

// One lesson in Learn (liveworkspace/docs/specs/011-workbench/learn.md): a card in the desktop grid, a row on a phone.
// Its illustration, name and line, then its state (Done, how far, how long, or why it can't start here) and one
// button, filled only on the up-next lesson. The button stretches over the whole card, so a press anywhere starts it,
// and it is what the arrow keys move between (`data-learn-action`); Untick sits above it.

const TickGlyph = lucideGlyph(lucideCheck, 11);

const STRETCH = "after:absolute after:inset-0 after:rounded-[inherit] after:content-['']";

function DoneChip({ inFile = false }: { inFile?: boolean }) {
  return (
    <Chip
      icon={<TickGlyph />}
      className="bg-emerald-50 px-1.5 py-px text-[11px] font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
    >
      {inFile ? 'Done in this file' : 'Done'}
    </Chip>
  );
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span
        aria-hidden
        className="block h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        <span
          className="block h-full rounded-full bg-brand-600 dark:bg-brand-400"
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </span>
      <span className="truncate text-[11px] font-medium tabular-nums text-brand-700 dark:text-brand-300">
        {label}
      </span>
    </span>
  );
}

// What sits left of the button.
function Status({
  lesson,
  state,
  length,
}: {
  lesson: LearnEntry;
  state: LessonState;
  length: string | undefined;
}) {
  if (lesson.unavailable)
    return (
      <span className="min-w-0 flex-1 truncate text-[12px] text-slate-600 dark:text-slate-300">
        {state === 'done' ? <DoneChip /> : lesson.unavailable}
      </span>
    );
  if (state === 'in-progress' && lesson.progress)
    return <ProgressBar value={lesson.progress.value} label={lesson.progress.label} />;
  if (state === 'done')
    return (
      <span className="flex min-w-0 flex-1 items-center">
        <DoneChip />
      </span>
    );
  return (
    <span className="min-w-0 flex-1 truncate text-[12px] tabular-nums text-slate-600 dark:text-slate-300">
      {metaLine(lesson, length)}
    </span>
  );
}

function Action({
  lesson,
  state,
  suggested,
  onStart,
}: {
  lesson: LearnEntry;
  state: LessonState;
  suggested: boolean;
  onStart: (key: string) => void;
}) {
  if (lesson.unavailable)
    return (
      // Still a stop for the arrow keys and a screen reader, saying why it can't start: it starts nothing.
      <button
        type="button"
        data-learn-action=""
        aria-disabled="true"
        aria-label={`${lesson.title}: ${lesson.unavailable}`}
        className={`absolute inset-0 cursor-default rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500`}
      />
    );
  const word = actionWord(lesson, state);
  const variant = suggested ? 'primary' : state === 'done' ? 'ghost' : 'secondary';
  return (
    <button
      type="button"
      data-learn-action=""
      {...(suggested ? { 'data-learn-up-next': '' } : {})}
      aria-label={`${word}: ${lesson.title}`}
      onClick={() => onStart(lesson.key)}
      className={`${buttonClassName({ variant, size: 'xs' })} shrink-0 whitespace-nowrap px-2.5 py-1 ${STRETCH}`}
    >
      {word}
    </button>
  );
}

// Done in this file (Work Tracker 1939): said in green, with Untick above the stretched button.
function InFile({ lesson, compact }: { lesson: LearnEntry; compact: boolean }) {
  const untick = lesson.onUntick ? (
    <button
      type="button"
      onClick={lesson.onUntick}
      className="relative z-10 cursor-pointer font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 dark:text-slate-200 dark:hover:text-white"
    >
      Untick
    </button>
  ) : null;
  if (compact)
    return (
      <span className="flex items-center gap-2 text-[12px]">
        <span className="font-medium text-emerald-700 dark:text-emerald-300">
          Done in this file
        </span>
        {untick}
      </span>
    );
  return (
    <span className="mt-0.5 block text-[12px] leading-snug">
      <span className="flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
        <TickGlyph />
        Already done in this file
      </span>
      <span className="text-slate-600 dark:text-slate-300">This file already shows it. </span>
      {untick}
    </span>
  );
}

function LengthBadge({ lesson, length }: { lesson: LearnEntry; length: string }) {
  return (
    <Chip
      icon={<LengthGlyph kind={lesson.kind} />}
      className="absolute right-2 top-2 bg-white/90 px-1.5 py-px text-[11px] font-medium tabular-nums text-slate-700 shadow-sm dark:bg-slate-900/85 dark:text-slate-200"
    >
      {length}
    </Chip>
  );
}

const FRAME = (suggested: boolean) =>
  `group relative overflow-hidden rounded-xl border bg-white transition-[border-color,box-shadow] duration-micro has-[[data-learn-action]:focus-visible]:ring-2 has-[[data-learn-action]:focus-visible]:ring-brand-500 dark:bg-slate-900 ${
    suggested
      ? 'border-brand-500 shadow-[0_0_0_1px_var(--color-brand-500)] dark:border-brand-400 dark:shadow-[0_0_0_1px_var(--color-brand-400)]'
      : 'border-slate-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-700 dark:hover:border-slate-600'
  }`;

export function LearnLessonCard({
  lesson,
  length,
  suggested,
  compact,
  onStart,
}: {
  lesson: LearnEntry;
  length: string | undefined;
  suggested: boolean;
  /** A phone's row rather than a card. */
  compact: boolean;
  onStart: (key: string) => void;
}) {
  const state = lessonState(lesson);
  const faded = state === 'done';
  const art = (
    <LessonArt id={lesson.id} icon={lesson.icon} faded={faded} compact={compact}>
      {!compact && length ? <LengthBadge lesson={lesson} length={length} /> : null}
    </LessonArt>
  );
  if (compact)
    return (
      <li
        data-learn-lesson={lesson.id}
        data-learn-state={state}
        className={`${FRAME(suggested)} flex min-h-[4.75rem]`}
      >
        {art}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-2.5 pl-3 pr-2.5">
          <p className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-[14px] font-semibold leading-tight text-slate-900 dark:text-white">
              {lesson.title}
            </span>
            {length ? (
              <span className="shrink-0 text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                {length}
              </span>
            ) : null}
          </p>
          <div className="flex min-h-7 items-center gap-2">
            {lesson.doneInFile && state === 'done' ? (
              <span className="min-w-0 flex-1">
                <InFile lesson={lesson} compact />
              </span>
            ) : (
              <Status lesson={lesson} state={state} length={length} />
            )}
            <Action lesson={lesson} state={state} suggested={suggested} onStart={onStart} />
          </div>
        </div>
      </li>
    );
  return (
    <li
      data-learn-lesson={lesson.id}
      data-learn-state={state}
      className={`${FRAME(suggested)} flex flex-col`}
    >
      {art}
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5">
        <h4 className="text-[13.5px] font-semibold leading-tight text-slate-900 dark:text-white">
          {lesson.title}
        </h4>
        {lesson.doneInFile && state === 'done' ? (
          <InFile lesson={lesson} compact={false} />
        ) : (
          <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-slate-600 dark:text-slate-300">
            {lesson.line}
          </p>
        )}
        <div className="mt-auto flex min-h-7 items-center gap-2 pt-3">
          <Status lesson={lesson} state={state} length={length} />
          <Action lesson={lesson} state={state} suggested={suggested} onStart={onStart} />
        </div>
      </div>
    </li>
  );
}
