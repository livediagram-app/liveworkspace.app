import {
  DEFAULT_LEARN_LEVEL,
  LEARN_LEVEL_NAMES,
  LEARN_LEVELS,
  type LearnEntry,
  type LearnLesson,
  type LearnLevel,
} from './learn-store';

// What Learn works out from the lessons (liveworkspace/docs/specs/011-workbench/learn.md): each level's lessons and
// counts, a lesson's state, the lesson it suggests, the level it opens on, the note when a level is finished, and the
// arrow keys' moves. Pure, so every rule has a test of its own.

export type LessonState = 'done' | 'in-progress' | 'not-started';

/** In progress while it has a record of how far it got; else done once taken or done in this file. */
export function lessonState(lesson: LearnLesson): LessonState {
  if (lesson.progress) return 'in-progress';
  if (lesson.done || lesson.doneInFile) return 'done';
  return 'not-started';
}

export const isDone = (lesson: LearnLesson) => lessonState(lesson) === 'done';

export const levelOf = (lesson: LearnLesson): LearnLevel => lesson.level ?? DEFAULT_LEARN_LEVEL;

export type LevelSummary = {
  level: LearnLevel;
  name: string;
  /** Those that can start here first, each group in the app's order. */
  lessons: readonly LearnEntry[];
  done: number;
  total: number;
  /** Every lesson in it done (and it has some). */
  complete: boolean;
};

export function levelSummaries(lessons: readonly LearnEntry[]): LevelSummary[] {
  return LEARN_LEVELS.map((level) => {
    const mine = lessons.filter((l) => levelOf(l) === level);
    const ordered = [...mine.filter((l) => !l.unavailable), ...mine.filter((l) => l.unavailable)];
    const done = mine.filter(isDone).length;
    return {
      level,
      name: LEARN_LEVEL_NAMES[level],
      lessons: ordered,
      done,
      total: mine.length,
      complete: mine.length > 0 && done === mine.length,
    };
  });
}

/** The one lesson Learn suggests: the first in progress, else the first not done, that can start here. */
export function upNext(summaries: readonly LevelSummary[]): LearnEntry | null {
  const startable = summaries.flatMap((s) => s.lessons).filter((l) => !l.unavailable);
  return (
    startable.find((l) => lessonState(l) === 'in-progress') ??
    startable.find((l) => lessonState(l) === 'not-started') ??
    null
  );
}

/** The level the person was on as they last left Learn, and whether it was finished then. */
export type LearnVisit = { level: LearnLevel; complete: boolean };

export function openingLevel(
  summaries: readonly LevelSummary[],
  last: LearnVisit | null,
): LearnLevel {
  const at = (level: LearnLevel) => summaries.find((s) => s.level === level)!;
  // A level finished since the last visit: open on it, with its note.
  if (last && !last.complete && at(last.level).complete) return last.level;
  const next = upNext(summaries);
  if (next) return levelOf(next);
  const withLessons = summaries.filter((s) => s.total > 0);
  const unfinished = withLessons.find((s) => !s.complete);
  return (unfinished ?? withLessons[withLessons.length - 1])?.level ?? DEFAULT_LEARN_LEVEL;
}

/** Every lesson done (and there are some). */
export const allDone = (summaries: readonly LevelSummary[]) =>
  summaries.some((s) => s.total > 0) && summaries.every((s) => s.total === 0 || s.complete);

export type FinishedNote = { level: LevelSummary; next: LevelSummary; first: string; more: number };

/** A finished level with a later one still to do: "Beginner done. Intermediate is next: Card Types and 1 more." */
export function finishedNote(
  summaries: readonly LevelSummary[],
  level: LearnLevel,
): FinishedNote | null {
  const i = summaries.findIndex((s) => s.level === level);
  const here = summaries[i];
  if (!here?.complete) return null;
  const next = summaries.slice(i + 1).find((s) => s.lessons.some((l) => !isDone(l)));
  if (!next) return null;
  const todo = next.lessons.filter((l) => !isDone(l));
  return { level: here, next, first: todo[0]!.title, more: todo.length - 1 };
}

/** "Card Types and 1 more", "Card Types". */
export const nextWords = (note: FinishedNote) =>
  note.more > 0 ? `${note.first} and ${note.more} more` : note.first;

/** Where an arrow key moves focus in a grid of `count` lessons, `columns` across; null for any other key. */
export function gridMove(
  key: string,
  index: number,
  count: number,
  columns: number,
): number | null {
  if (count === 0) return null;
  const across = Math.max(1, columns);
  const to =
    key === 'ArrowRight'
      ? index + 1
      : key === 'ArrowLeft'
        ? index - 1
        : key === 'ArrowDown'
          ? index + across
          : key === 'ArrowUp'
            ? index - across
            : key === 'Home'
              ? 0
              : key === 'End'
                ? count - 1
                : null;
  if (to === null) return null;
  return Math.min(count - 1, Math.max(0, to));
}

/** The words on a lesson's button for its state: Resume, Watch Again, Watch, Start. */
export function actionWord(lesson: LearnLesson, state: LessonState = lessonState(lesson)): string {
  if (state === 'in-progress') return 'Resume';
  if (state === 'done') return lesson.kind === 'watch' ? 'Watch Again' : 'Again';
  return lesson.kind === 'watch' ? 'Watch' : 'Start';
}

/** The line under a not-started lesson: "Watch · 20 s", "Tour · 3 missions", "Tour". */
export function metaLine(lesson: LearnLesson, length = lesson.length): string {
  const verb = lesson.kind === 'watch' ? 'Watch' : 'Tour';
  return length ? `${verb} · ${length}` : verb;
}
