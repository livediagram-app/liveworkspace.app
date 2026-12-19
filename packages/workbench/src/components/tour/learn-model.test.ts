// Learn's rules (liveworkspace/docs/specs/011-workbench/learn.md): levels with ungraded lessons, a lesson's state, up
// next, the level it opens on, the finished note, the arrows' moves and the words on its buttons.
import { describe, expect, it } from 'vitest';
import {
  actionWord,
  allDone,
  finishedNote,
  gridMove,
  isDone,
  lessonState,
  levelOf,
  levelSummaries,
  metaLine,
  nextWords,
  openingLevel,
  upNext,
} from './learn-model';
import type { LearnEntry } from './learn-store';

const lesson = (id: string, more: Partial<LearnEntry> = {}): LearnEntry => ({
  key: `s:${id}`,
  source: 's',
  id,
  title: id,
  line: `${id} line`,
  start: () => {},
  ...more,
});

describe('a lesson', () => {
  it('is in progress while it has a record, else done once taken or done in this file', () => {
    expect(lessonState(lesson('a'))).toBe('not-started');
    expect(lessonState(lesson('a', { done: true }))).toBe('done');
    expect(lessonState(lesson('a', { doneInFile: true }))).toBe('done');
    expect(lessonState(lesson('a', { done: true, progress: { value: 0.5, label: 'half' } }))).toBe(
      'in-progress',
    );
    expect(isDone(lesson('a', { done: true }))).toBe(true);
  });

  it('is Beginner until it is graded', () => {
    expect(levelOf(lesson('a'))).toBe('beginner');
    expect(levelOf(lesson('a', { level: 'advanced' }))).toBe('advanced');
  });

  it('names its action and its length for its kind and state', () => {
    expect(actionWord(lesson('a', { kind: 'watch' }))).toBe('Watch');
    expect(actionWord(lesson('a'))).toBe('Start');
    expect(actionWord(lesson('a', { kind: 'watch', done: true }))).toBe('Watch Again');
    expect(actionWord(lesson('a', { done: true }))).toBe('Again');
    expect(actionWord(lesson('a', { progress: { value: 0.2, label: 'x' } }))).toBe('Resume');
    expect(metaLine(lesson('a', { kind: 'watch', length: '20 s' }))).toBe('Watch · 20 s');
    expect(metaLine(lesson('a'), '6 steps')).toBe('Tour · 6 steps');
    expect(metaLine(lesson('a'))).toBe('Tour');
  });
});

describe('levels', () => {
  it('groups by level, those that start here first, and counts what is done', () => {
    const s = levelSummaries([
      lesson('far', { unavailable: 'Plays in a Draw tab' }),
      lesson('here', { done: true }),
      lesson('mid', { level: 'intermediate' }),
    ]);
    expect(s.map((x) => x.name)).toEqual(['Beginner', 'Intermediate', 'Advanced']);
    expect(s[0]!.lessons.map((l) => l.id)).toEqual(['here', 'far']);
    expect(s[0]).toMatchObject({ done: 1, total: 2, complete: false });
    expect(s[2]).toMatchObject({ done: 0, total: 0, complete: false });
  });

  it('is all done only with lessons, each done', () => {
    expect(allDone(levelSummaries([]))).toBe(false);
    expect(allDone(levelSummaries([lesson('a', { done: true })]))).toBe(true);
    expect(allDone(levelSummaries([lesson('a', { done: true }), lesson('b')]))).toBe(false);
  });
});

describe('up next', () => {
  it('is the first in progress, else the first not done, that can start here', () => {
    const later = lesson('later', {
      level: 'intermediate',
      progress: { value: 0.4, label: '4 s' },
    });
    expect(upNext(levelSummaries([lesson('a'), later]))?.id).toBe('later');
    expect(
      upNext(
        levelSummaries([
          lesson('x', { unavailable: 'no' }),
          lesson('a', { done: true }),
          lesson('b'),
        ]),
      )?.id,
    ).toBe('b');
    expect(upNext(levelSummaries([lesson('a', { done: true })]))).toBeNull();
  });
});

describe('the level it opens on', () => {
  it('opens someone new on Beginner, and someone coming back on their next lesson', () => {
    expect(
      openingLevel(levelSummaries([lesson('a'), lesson('b', { level: 'advanced' })]), null),
    ).toBe('beginner');
    expect(
      openingLevel(
        levelSummaries([lesson('a', { done: true }), lesson('b', { level: 'intermediate' })]),
        null,
      ),
    ).toBe('intermediate');
  });

  it('opens on a level just finished since the last visit', () => {
    const s = levelSummaries([lesson('a', { done: true }), lesson('b', { level: 'intermediate' })]);
    expect(openingLevel(s, { level: 'beginner', complete: false })).toBe('beginner');
    expect(openingLevel(s, { level: 'beginner', complete: true })).toBe('intermediate');
  });

  it('opens on the last level with lessons once everything is done, or the first unfinished one left', () => {
    expect(
      openingLevel(
        levelSummaries([
          lesson('a', { done: true }),
          lesson('b', { level: 'intermediate', done: true }),
        ]),
        null,
      ),
    ).toBe('intermediate');
    expect(
      openingLevel(
        levelSummaries([
          lesson('a', { done: true }),
          lesson('b', { level: 'advanced', unavailable: 'no' }),
        ]),
        null,
      ),
    ).toBe('advanced');
    expect(openingLevel(levelSummaries([]), null)).toBe('beginner');
  });
});

describe('the finished note', () => {
  it('names the next level with lessons to do, the first of them and how many more', () => {
    const s = levelSummaries([
      lesson('a', { done: true }),
      lesson('c', { level: 'advanced', title: 'Run the Room' }),
      lesson('d', { level: 'advanced' }),
    ]);
    const note = finishedNote(s, 'beginner')!;
    expect(note.next.name).toBe('Advanced');
    expect(nextWords(note)).toBe('Run the Room and 1 more');
    expect(nextWords({ ...note, more: 0 })).toBe('Run the Room');
  });

  it('is absent while the level is unfinished, or with nothing after it to do', () => {
    const s = levelSummaries([lesson('a', { done: true }), lesson('b')]);
    expect(finishedNote(s, 'beginner')).toBeNull();
    expect(finishedNote(levelSummaries([lesson('a', { done: true })]), 'beginner')).toBeNull();
  });
});

describe('the arrows', () => {
  it('move along and across the grid, held at its ends', () => {
    expect(gridMove('ArrowRight', 0, 5, 3)).toBe(1);
    expect(gridMove('ArrowLeft', 0, 5, 3)).toBe(0);
    expect(gridMove('ArrowDown', 1, 5, 3)).toBe(4);
    expect(gridMove('ArrowDown', 3, 5, 3)).toBe(4);
    expect(gridMove('ArrowUp', 4, 5, 3)).toBe(1);
    expect(gridMove('Home', 3, 5, 3)).toBe(0);
    expect(gridMove('End', 0, 5, 3)).toBe(4);
    expect(gridMove('ArrowDown', 0, 5, 0)).toBe(1);
    expect(gridMove('Enter', 0, 5, 3)).toBeNull();
    expect(gridMove('ArrowRight', 0, 0, 3)).toBeNull();
  });
});
