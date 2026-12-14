// @vitest-environment jsdom
// New plans' names (docs/specs/007-editor/templates-by-mode.md "The project's name"): a default name a recent plan of
// this browser's already has is numbered, the plan being named never counts against itself, and a name the person
// typed is marked theirs.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { writeThisBrowser } from '@liveworkspace/explorer/this-browser';
import {
  NAMED_BY_PERSON_MAX,
  RECENT_DAYS,
  RECENT_NAMES_MAX,
  giveDefaultName,
  isNamedByPerson,
  markNamedByPerson,
  recentPlanNames,
  rememberPlanName,
} from './recent-plan-names';

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('a new plan’s default name', () => {
  it('is the template’s name while no recent plan has it', () => {
    expect(giveDefaultName('Sprint Board', NOW)).toBe('Sprint Board');
    expect(giveDefaultName('Hiring Pipeline', NOW)).toBe('Hiring Pipeline');
  });

  it('is numbered past the recent plans that have it, never twice the same', () => {
    expect(giveDefaultName('Untitled plan', NOW)).toBe('Untitled plan');
    expect(giveDefaultName('Untitled plan', NOW + 1)).toBe('Untitled plan 2');
    expect(giveDefaultName('Untitled plan', NOW + 2)).toBe('Untitled plan 3');
    expect(giveDefaultName('Sprint Board', NOW + 3)).toBe('Sprint Board');
    expect(giveDefaultName('Sprint Board', NOW + 4)).toBe('Sprint Board 2');
  });

  it('counts this browser’s Offline plans, not its trashed ones', () => {
    writeThisBrowser('liveplanner', [
      {
        id: 'a',
        title: 'Sprint Board',
        createdAt: 1,
        updatedAt: 1,
        lastOpenedAt: null,
        trashedAt: null,
      },
      { id: 'b', title: 'Roadmap', createdAt: 1, updatedAt: 1, lastOpenedAt: null, trashedAt: 5 },
    ]);
    expect(giveDefaultName('Sprint Board', NOW)).toBe('Sprint Board 2');
    expect(giveDefaultName('Roadmap', NOW)).toBe('Roadmap');
  });

  it('never counts the name the plan being named wears, and forgets it once replaced', () => {
    expect(giveDefaultName('Untitled plan', NOW)).toBe('Untitled plan');
    expect(giveDefaultName('Untitled plan', NOW + 1, 'Untitled plan')).toBe('Untitled plan');
    expect(giveDefaultName('Sprint Board', NOW + 2, 'Untitled plan')).toBe('Sprint Board');
    expect(recentPlanNames(NOW + 3).has('Untitled plan')).toBe(false);
    expect(giveDefaultName('Untitled plan', NOW + 3)).toBe('Untitled plan');
  });

  it('forgets names given longer ago than the recent window', () => {
    rememberPlanName('Sprint Board', NOW - (RECENT_DAYS + 1) * DAY);
    expect(giveDefaultName('Sprint Board', NOW)).toBe('Sprint Board');
  });

  it('keeps at most RECENT_NAMES_MAX names', () => {
    for (let i = 0; i < RECENT_NAMES_MAX + 5; i += 1) rememberPlanName(`Plan ${i}`, NOW + i);
    const names = recentPlanNames(NOW + RECENT_NAMES_MAX + 5);
    expect(names.size).toBe(RECENT_NAMES_MAX);
    expect(names.has('Plan 0')).toBe(false);
  });

  it('names as if nothing were recent where the store is unreadable or broken', () => {
    localStorage.setItem('liveplanner:recent-plan-names', '{not json');
    expect(giveDefaultName('Sprint Board', NOW)).toBe('Sprint Board');
    localStorage.setItem('liveplanner:recent-plan-names', '{"a":1}');
    expect(recentPlanNames(NOW).size).toBe(0);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(() => rememberPlanName('Roadmap', NOW)).not.toThrow();
  });
});

describe('a name the person typed', () => {
  it('is marked theirs, per plan', () => {
    expect(isNamedByPerson('p1')).toBe(false);
    markNamedByPerson('p1');
    markNamedByPerson('p1');
    expect(isNamedByPerson('p1')).toBe(true);
    expect(isNamedByPerson('p2')).toBe(false);
  });

  it('keeps the newest NAMED_BY_PERSON_MAX marks', () => {
    for (let i = 0; i < NAMED_BY_PERSON_MAX + 1; i += 1) markNamedByPerson(`p${i}`);
    expect(isNamedByPerson('p0')).toBe(false);
    expect(isNamedByPerson(`p${NAMED_BY_PERSON_MAX}`)).toBe(true);
  });
});
