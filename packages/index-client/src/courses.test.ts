// A space's course counts (one-explorer-contracts.md "Courses in a space"): passed, in progress, overdue and not
// started never overlap and always add up to the people assigned.
import { describe, expect, it } from 'vitest';
import { spaceCourseCounts, type SpaceCourseCounts } from './index';

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const sum = (c: SpaceCourseCounts) => c.passed + c.inProgress + c.overdue + c.notStarted;

describe('spaceCourseCounts', () => {
  it('splits the people before the due date into passed, in progress and not started', () => {
    expect(spaceCourseCounts(10, 6, 2, NOW + DAY, NOW)).toEqual({
      assigned: 10,
      passed: 2,
      inProgress: 4,
      overdue: 0,
      notStarted: 4,
    });
  });

  it('counts the same without a due date, and nobody overdue', () => {
    expect(spaceCourseCounts(5, 3, 1, undefined, NOW)).toEqual({
      assigned: 5,
      passed: 1,
      inProgress: 2,
      overdue: 0,
      notStarted: 2,
    });
  });

  it('counts everyone not passed as overdue once the due date has gone, started or not', () => {
    expect(spaceCourseCounts(10, 6, 2, NOW - 1, NOW)).toEqual({
      assigned: 10,
      passed: 2,
      inProgress: 0,
      overdue: 8,
      notStarted: 0,
    });
  });

  it('is not overdue at the very moment it is due', () => {
    expect(spaceCourseCounts(3, 1, 0, NOW, NOW).overdue).toBe(0);
  });

  it('reads a course nobody has started as all not started', () => {
    expect(spaceCourseCounts(4, 0, 0, undefined, NOW)).toEqual({
      assigned: 4,
      passed: 0,
      inProgress: 0,
      overdue: 0,
      notStarted: 4,
    });
  });

  it('never counts more in progress than are left, nor anything below zero', () => {
    // More learners than people assigned (someone left the team after starting).
    const over = spaceCourseCounts(3, 5, 1, undefined, NOW);
    expect(over).toEqual({ assigned: 3, passed: 1, inProgress: 2, overdue: 0, notStarted: 0 });
    const allPassed = spaceCourseCounts(2, 3, 3, NOW - 1, NOW);
    expect(allPassed.overdue).toBe(0);
    expect(allPassed.notStarted).toBe(0);
    expect(allPassed.inProgress).toBe(0);
  });

  it('adds up to the people assigned whenever no more passed than were assigned', () => {
    for (const due of [undefined, NOW - 1, NOW + 1]) {
      for (let started = 0; started <= 6; started++) {
        for (let passed = 0; passed <= Math.min(started, 6); passed++) {
          expect(sum(spaceCourseCounts(6, started, passed, due, NOW))).toBe(6);
        }
      }
    }
  });
});
