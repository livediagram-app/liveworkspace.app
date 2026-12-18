'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { buttonClassName, lucideGlyph } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { getStartedHeroArt } from '@liveworkspace/ui/dialog-hero-art/get-started';
import { lucideGraduationCap, lucideTrophy } from '@liveworkspace/icons/lucide';
import { Dialog } from '../dialogs/Dialog';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import {
  allDone,
  finishedNote,
  isDone,
  levelSummaries,
  nextWords,
  openingLevel,
  gridMove,
  upNext,
  type LearnVisit,
  type LevelSummary,
} from './learn-model';
import { LEARN_LEVELS, type LearnEntry, type LearnLevel } from './learn-store';
import { LearnLessonCard } from './LearnLessonCard';
import {
  LearnRing,
  LevelRail,
  LevelSwitch,
  UpNextBar,
  UpNextBlock,
  levelTabId,
} from './LearnLevels';

// Learn (liveworkspace/docs/specs/011-workbench/learn.md): the curriculum modal every app's footer Learn button opens.
// Presentational: the lessons come in (LearnHost joins them from every source), a pick and the close go out. On a
// desktop a rail of levels beside a grid of lesson cards; on a phone a sheet with a three-way level switch, rows and
// Up Next pinned at its foot.

const CapGlyph = lucideGlyph(lucideGraduationCap, 20);
const TrophyGlyph = lucideGlyph(lucideTrophy, 18);

/** Each level's line under its name, until an app gives its own. */
export const LEVEL_LINES: Record<LearnLevel, string> = {
  beginner: 'The first things to know, a minute or less each.',
  intermediate: 'Make it your own and work faster.',
  advanced: 'Everything the experts use.',
};

// The All / To Do toggle's printed words; the help's label guard reads this table.
export const LEARN_FILTER_LABELS = {
  all: 'All',
  todo: 'To Do',
} as const;
export const DEFAULT_LEARN_SUBTITLE = 'Short lessons to get you going.';
export const DEFAULT_LEARN_NOTE = 'Your progress follows your account.';

// The level the person was on as Learn last closed, so a level they have just finished opens with its note.
let lastVisit: LearnVisit | null = null;

export function resetLearnVisitForTests(): void {
  lastVisit = null;
}

type Filter = 'all' | 'todo';

export type LearnModalProps = {
  lessons: readonly LearnEntry[];
  loading?: boolean;
  /** The app's line under Learn ("From your first shape to running a workshop."). */
  subtitle?: string;
  /** The footer's note; null for none. */
  note?: string | null;
  /** Each level's line, where the app has its own. */
  levelLines?: Partial<Record<LearnLevel, string>>;
  /** Lengths worked out as it opened, by lesson key. */
  lengths?: Readonly<Record<string, string>>;
  help?: ReactNode;
  onStart: (key: string) => void;
  onClose: () => void;
};

export function LearnModal({
  lessons,
  loading = false,
  subtitle = DEFAULT_LEARN_SUBTITLE,
  note = DEFAULT_LEARN_NOTE,
  levelLines,
  lengths = {},
  help,
  onStart,
  onClose,
}: LearnModalProps) {
  const titleId = useId();
  const idBase = useId();
  const panelId = `${idBase}-panel`;
  const phone = useIsMobileViewport();
  const summaries = useMemo(() => levelSummaries(lessons), [lessons]);
  const next = upNext(summaries);
  const everything = allDone(summaries);
  const anyDone = lessons.some(isDone);
  const done = lessons.filter(isDone).length;

  // Opened on the level it works out (and again once loading ends) until the person chooses one.
  const [opening] = useState(() => lastVisit);
  const [chosen, setChosen] = useState<LearnLevel | null>(null);
  const level = chosen ?? openingLevel(summaries, opening);
  const here = summaries.find((s) => s.level === level)!;
  const [filterChosen, setFilter] = useState<Filter | null>(null);
  const filter: Filter = filterChosen ?? (everything ? 'todo' : 'all');
  const [stayed, setStayed] = useState<ReadonlySet<LearnLevel>>(new Set());
  const note2 = stayed.has(level) ? null : finishedNote(summaries, level);

  // Remembered as it closes or starts a lesson: the level and whether it was finished then.
  const visitRef = useRef<LearnVisit>({ level, complete: here.complete });
  useEffect(() => {
    visitRef.current = { level, complete: here.complete };
  });
  useEffect(
    () => () => {
      lastVisit = visitRef.current;
    },
    [],
  );

  const choose = (to: LearnLevel) => {
    if (to === level) return;
    setChosen(to);
  };
  const start = (key: string) => {
    lastVisit = visitRef.current;
    onStart(key);
  };

  // Focus on the up-next lesson as it opens (or as loading ends), but not on a touch screen, where it would only light it.
  const bodyRef = useRef<HTMLDivElement>(null);
  const focusedOnce = useRef(false);
  useEffect(() => {
    if (loading || focusedOnce.current) return;
    const body = bodyRef.current;
    if (!body) return;
    focusedOnce.current = true;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    const target =
      body.querySelector<HTMLElement>('[data-learn-up-next]') ??
      body.querySelector<HTMLElement>('[data-learn-action]');
    target?.focus({ preventScroll: false });
  }, [loading]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, [contenteditable="true"]')) return;
    const n = ['1', '2', '3'].indexOf(e.key);
    if (n >= 0) {
      const to = summaries[n];
      if (to && to.total > 0) {
        e.preventDefault();
        choose(to.level);
      }
      return;
    }
    if (!target.matches('[data-learn-action]')) return;
    const actions = [
      ...(bodyRef.current?.querySelectorAll<HTMLElement>('[data-learn-action]') ?? []),
    ];
    const at = actions.indexOf(target);
    const to = gridMove(e.key, at, actions.length, phone ? 1 : columnsOf(actions));
    if (to === null) return;
    e.preventDefault();
    actions[to]?.focus();
  };

  const shown = here.lessons.filter((l) => filter === 'all' || !isDone(l));
  const lengthOf = (l: LearnEntry) => l.length ?? lengths[l.key];
  const empty = !loading && lessons.length === 0;

  const heading = (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h3 className="text-[16px] font-semibold leading-tight text-slate-900 dark:text-white">
          {here.name}
        </h3>
        <p className="mt-1 text-[13px] leading-snug text-slate-600 dark:text-slate-300">
          {levelLines?.[level] ?? LEVEL_LINES[level]}{' '}
          <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {here.done} of {here.total} done
          </span>
        </p>
      </div>
      {phone ? null : <FilterSwitch value={filter} onChange={setFilter} />}
    </div>
  );

  const lessonsList = (
    <>
      {note2 ? (
        <FinishedNoteCard
          note={note2}
          onStay={() => setStayed((s) => new Set([...s, level]))}
          onNext={() => choose(note2.next.level)}
        />
      ) : null}
      {shown.length === 0 ? (
        <NothingLeft
          everything={everything}
          total={lessons.length}
          level={here}
          onShowAll={() => setFilter('all')}
        />
      ) : (
        <ul
          key={`${level}-${filter}`}
          className={
            phone
              ? 'flex flex-col gap-2 motion-safe:animate-fade-in'
              : 'grid grid-cols-2 gap-3 motion-safe:animate-fade-in lg:grid-cols-3'
          }
        >
          {shown.map((l) => (
            <LearnLessonCard
              key={l.key}
              lesson={l}
              length={lengthOf(l)}
              suggested={l.key === next?.key}
              compact={phone}
              onStart={start}
            />
          ))}
        </ul>
      )}
    </>
  );

  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      initialFocus="container"
      className="max-h-[calc(100dvh-2rem)] overflow-hidden sm:h-[min(44rem,calc(100dvh-2rem))] max-sm:h-[85dvh]"
    >
      <HeroDialogHeader
        art={getStartedHeroArt}
        titleId={titleId}
        title="Learn"
        subtitle={subtitle}
        actions={loading || empty ? null : <LearnRing done={done} total={lessons.length} />}
        help={help ?? workbenchHelp('learn')}
        onClose={onClose}
      />
      <div
        ref={bodyRef}
        data-learn=""
        data-learn-layout={phone ? 'phone' : 'desktop'}
        onKeyDown={onKeyDown}
        className="flex min-h-0 flex-1 flex-col"
      >
        {loading ? (
          <LearnSkeleton phone={phone} />
        ) : empty ? (
          <NoLessons />
        ) : phone ? (
          <>
            <div className="shrink-0 px-4 pt-3">
              <LevelSwitch
                summaries={summaries}
                level={level}
                onChoose={choose}
                idBase={idBase}
                panelId={panelId}
              />
            </div>
            <section
              id={panelId}
              role="tabpanel"
              aria-labelledby={levelTabId(idBase, level)}
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-4 pt-3"
            >
              {heading}
              {lessonsList}
            </section>
            {next ? <UpNextBar lesson={next} length={lengthOf(next)} onStart={start} /> : null}
          </>
        ) : (
          <div className="flex min-h-0 flex-1">
            <div
              data-learn-rail=""
              className="flex w-[13.5rem] shrink-0 flex-col gap-3 border-r border-slate-200 bg-slate-50 px-3 py-4 dark:border-slate-700 dark:bg-slate-950/40"
            >
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Levels
              </p>
              <LevelRail
                summaries={summaries}
                level={level}
                onChoose={choose}
                idBase={idBase}
                panelId={panelId}
              />
              <div className="flex-1" />
              {next ? (
                <UpNextBlock
                  lesson={next}
                  length={lengthOf(next)}
                  anyDone={anyDone}
                  onStart={start}
                />
              ) : null}
            </div>
            <section
              id={panelId}
              role="tabpanel"
              aria-labelledby={levelTabId(idBase, level)}
              className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-4"
            >
              {heading}
              {lessonsList}
            </section>
          </div>
        )}
        {phone ? null : <LearnFooter note={note} loading={loading} />}
      </div>
    </Dialog>
  );
}

// How many cards sit on the grid's first row: the arrows' step up and down.
function columnsOf(actions: readonly HTMLElement[]): number {
  const cards = actions.map((a) => a.closest('li')).filter((li): li is HTMLLIElement => !!li);
  const top = cards[0]?.offsetTop;
  const n = cards.filter((li) => li.offsetTop === top).length;
  return n > 0 && n < cards.length ? n : 3;
}

function FilterSwitch({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  return (
    <div
      role="group"
      aria-label="Show"
      className="flex shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
    >
      {(['all', 'todo'] as const).map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={value === f}
          onClick={() => onChange(f)}
          className={`flex h-6 cursor-pointer items-center rounded px-2 text-xs font-medium outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 ${
            value === f
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          {LEARN_FILTER_LABELS[f]}
        </button>
      ))}
    </div>
  );
}

function FinishedNoteCard({
  note,
  onStay,
  onNext,
}: {
  note: NonNullable<ReturnType<typeof finishedNote>>;
  onStay: () => void;
  onNext: () => void;
}) {
  return (
    <div
      role="status"
      data-learn-finished=""
      className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-3 dark:border-brand-500/30 dark:bg-brand-500/10"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-brand-700 shadow-sm ring-1 ring-brand-100 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-500/30"
      >
        <TrophyGlyph />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-slate-900 dark:text-white">
          {note.level.name} done. Nice work.
        </p>
        <p className="text-[13px] text-slate-600 dark:text-slate-300">
          {note.next.name} is next: {nextWords(note)}.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:justify-end">
        <button
          type="button"
          onClick={onStay}
          className={buttonClassName({ variant: 'ghost', size: 'sm' })}
        >
          Stay Here
        </button>
        <button
          type="button"
          onClick={onNext}
          className={buttonClassName({ variant: 'primary', size: 'sm' })}
        >
          Start {note.next.name}
        </button>
      </div>
    </div>
  );
}

function EmptyFrame({
  title,
  line,
  children,
}: {
  title: string;
  line: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <span
        aria-hidden
        className="mb-1 flex size-11 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700"
      >
        <CapGlyph />
      </span>
      <p className="text-[15px] font-semibold text-slate-900 dark:text-white">{title}</p>
      <p className="max-w-[22rem] text-pretty text-[13px] leading-snug text-slate-600 dark:text-slate-300">
        {line}
      </p>
      {children}
    </div>
  );
}

function NothingLeft({
  everything,
  total,
  level,
  onShowAll,
}: {
  everything: boolean;
  total: number;
  level: LevelSummary;
  onShowAll: () => void;
}) {
  return (
    <EmptyFrame
      title={everything ? 'Nothing Left to Learn Here' : `Every ${level.name} Lesson Is Done`}
      line={
        everything
          ? `All ${total} ${total === 1 ? 'lesson' : 'lessons'} here are done. Watch any again from All.`
          : 'Watch any again from All, or choose the next level.'
      }
    >
      <button
        type="button"
        onClick={onShowAll}
        className={`${buttonClassName({ variant: 'secondary', size: 'sm' })} mt-2`}
      >
        Show All Lessons
      </button>
    </EmptyFrame>
  );
}

function NoLessons() {
  return (
    <EmptyFrame
      title="No Lessons Here Yet"
      line="Lessons show here for what you are working on. Open a tab or select something to see its lessons."
    />
  );
}

const KEYS: readonly [string, string][] = [
  ['↑↓←→', 'Move'],
  ['Enter', 'Start'],
  ['1 2 3', 'Level'],
  ['Esc', 'Close'],
];

function LearnFooter({ note, loading }: { note: string | null; loading: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-4 border-t border-slate-200 px-5 py-2.5 dark:border-slate-700">
      <p className="min-w-0 flex-1 truncate text-[12px] text-slate-600 dark:text-slate-300">
        {loading ? 'Loading your progress…' : note}
      </p>
      <ul aria-label="Keys" className="flex items-center gap-3 pointer-coarse:hidden">
        {KEYS.map(([key, what]) => (
          <li
            key={what}
            className="flex items-center gap-1.5 text-[12px] text-slate-600 dark:text-slate-300"
          >
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-sans text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {key}
            </kbd>
            {what}
          </li>
        ))}
      </ul>
    </div>
  );
}

const PULSE = 'rounded-lg bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800';

function LearnSkeleton({ phone }: { phone: boolean }) {
  if (phone)
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading your progress"
        className="flex flex-col gap-3 px-4 pt-3"
      >
        <div className="flex gap-1">
          {LEARN_LEVELS.map((l) => (
            <div key={l} className={`h-11 flex-1 ${PULSE}`} />
          ))}
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-[4.75rem] ${PULSE}`} />
        ))}
      </div>
    );
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading your progress"
      className="flex min-h-0 flex-1"
    >
      <div className="flex w-[13.5rem] shrink-0 flex-col gap-2 border-r border-slate-200 bg-slate-50 px-3 py-4 dark:border-slate-700 dark:bg-slate-950/40">
        {LEARN_LEVELS.map((l) => (
          <div key={l} className={`h-14 ${PULSE}`} />
        ))}
      </div>
      <div className="grid flex-1 grid-cols-2 content-start gap-3 px-5 py-4 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`h-44 ${PULSE}`} />
        ))}
      </div>
    </div>
  );
}
