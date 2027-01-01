import { describe, expect, it } from 'vitest';
import {
  compareTrashDue,
  daysUntilPurge,
  isTrashExpired,
  purgeAtFromHeader,
  purgeAtHeaders,
  restorableDaysOf,
  TRASH_DAYS_FREE,
  TRASH_DAYS_PHRASE,
  TRASH_DAYS_MAX,
  TRASH_DAYS_PRO,
  TRASH_PURGE_AT_HEADER,
  TRASH_RETENTION_MS,
  trashCountdown,
  trashDaysLeft,
  trashDaysWords,
  trashLeavingSoon,
  trashLeftWords,
  trashPurgeDueAt,
  trashSoonWindow,
  trashStayDays,
} from './trash';

// The Trash's clock (docs/specs/013-workspace/trash.md): 30 days from
// deletion, "days left" rounded up, shared by the api cron, the Trash view
// and the Offline Mode local Trash so the three can never disagree.

const DAY = 24 * 60 * 60 * 1000;
const T0 = 1_700_000_000_000;

describe('trash clock', () => {
  it('keeps a document for 30 days', () => {
    expect(TRASH_RETENTION_MS).toBe(30 * DAY);
    expect(trashPurgeDueAt(T0)).toBe(T0 + 30 * DAY);
  });

  it('shows 30 days left the moment a document is deleted', () => {
    expect(trashDaysLeft(T0, T0)).toBe(30);
    expect(trashDaysLeft(T0, T0 + 1)).toBe(30);
  });

  it('rounds a part day up', () => {
    expect(trashDaysLeft(T0, T0 + DAY)).toBe(29);
    expect(trashDaysLeft(T0, T0 + 29 * DAY + 1)).toBe(1);
  });

  it('never shows fewer than zero days', () => {
    expect(trashDaysLeft(T0, T0 + 30 * DAY)).toBe(0);
    expect(trashDaysLeft(T0, T0 + 45 * DAY)).toBe(0);
  });

  it('is expired from the moment the 30 days are up', () => {
    expect(isTrashExpired(T0, T0 + 30 * DAY - 1)).toBe(false);
    expect(isTrashExpired(T0, T0 + 30 * DAY)).toBe(true);
  });
});

// Work Tracker 1582: the index's own date wins, by its space's tier; with none (an item from before, the Offline
// Mode Trash) the 30 days stand.
describe('trash clock with the index’s date', () => {
  it('keeps 7 days on Free and 30 on Pro, the longest any tier keeps', () => {
    expect(TRASH_DAYS_FREE).toBe(7);
    expect(TRASH_DAYS_PRO).toBe(30);
    expect(TRASH_DAYS_MAX).toBe(30);
  });

  it('reads the purge date the index gave, and 30 days without one', () => {
    expect(trashPurgeDueAt(T0, T0 + 7 * DAY)).toBe(T0 + 7 * DAY);
    expect(trashPurgeDueAt(T0, null)).toBe(T0 + 30 * DAY);
    expect(trashPurgeDueAt(T0, Number.NaN)).toBe(T0 + 30 * DAY);
    expect(trashDaysLeft(T0, T0, T0 + 7 * DAY)).toBe(7);
    expect(isTrashExpired(T0, T0 + 7 * DAY, T0 + 7 * DAY)).toBe(true);
    expect(isTrashExpired(T0, T0 + 7 * DAY, null)).toBe(false);
  });

  it('words days', () => {
    expect(trashDaysWords(1)).toBe('1 day');
    expect(trashDaysWords(7)).toBe('7 days');
  });

  it('reads the delete door’s header, and nothing from a missing or bad one', () => {
    expect(TRASH_PURGE_AT_HEADER).toBe('X-Trash-Purge-At');
    expect(purgeAtFromHeader(String(T0))).toBe(T0);
    expect(purgeAtFromHeader(null)).toBeNull();
    expect(purgeAtFromHeader(undefined)).toBeNull();
    expect(purgeAtFromHeader(' ')).toBeNull();
    expect(purgeAtFromHeader('soon')).toBeNull();
    expect(purgeAtFromHeader('-5')).toBeNull();
    expect(purgeAtFromHeader('1.5')).toBeNull();
  });

  it('puts a move’s date on the delete door’s 204, and nothing for a purge', () => {
    expect(purgeAtHeaders({ purgeAt: T0 })).toEqual({ 'X-Trash-Purge-At': String(T0) });
    expect(purgeAtHeaders(undefined)).toBeUndefined();
  });

  it('tells an agent the days a delete door’s answer gives, or 30 from an older api', () => {
    const at = (value: string | null) => ({ get: () => value });
    expect(restorableDaysOf(at(String(T0 + 7 * DAY)), T0)).toBe(7);
    expect(restorableDaysOf(at(null), T0)).toBe(30);
    expect(TRASH_DAYS_PHRASE).toBe('7 days on Free, 30 on Pro');
  });

  it('counts whole days to a purge date, never below zero', () => {
    expect(daysUntilPurge(T0 + 7 * DAY, T0)).toBe(7);
    expect(daysUntilPurge(T0 + 7 * DAY, T0 + 1)).toBe(7);
    expect(daysUntilPurge(T0, T0 + DAY)).toBe(0);
  });
});

describe('leaving soon', () => {
  it('is the last quarter of the stay, at least a day and at most a week', () => {
    expect(trashSoonWindow(30)).toBe(7);
    expect(trashSoonWindow(7)).toBe(2);
    expect(trashSoonWindow(1)).toBe(1);
    expect(trashStayDays(T0, T0 + 7 * DAY)).toBe(7);
    expect(trashStayDays(T0)).toBe(30);
    expect(trashStayDays(T0, T0)).toBe(1);
  });

  it('turns on by the item’s own date, on Free and on Pro', () => {
    // Pro: 30 days, soon from the last 7.
    expect(trashLeavingSoon(T0, T0 + 22 * DAY, null)).toBe(false);
    expect(trashLeavingSoon(T0, T0 + 23 * DAY, null)).toBe(true);
    // Free: 7 days, soon from the last 2.
    const free = T0 + 7 * DAY;
    expect(trashLeavingSoon(T0, T0 + 4 * DAY, free)).toBe(false);
    expect(trashLeavingSoon(T0, T0 + 5 * DAY, free)).toBe(true);
    expect(trashLeavingSoon(T0, T0 + 9 * DAY, free)).toBe(true);
  });
});

describe('compareTrashDue', () => {
  it('puts what goes soonest first by each one’s own date, then by name whatever its case, then by id', () => {
    const row = (id: string, ago: number, days: number | null, title: string | null = id) => ({
      id,
      title,
      trashedAt: T0 - ago * DAY,
      purgeAt: days === null ? null : T0 - ago * DAY + days * DAY,
    });
    const rows = [
      row('pro-new', 1, 30),
      row('free-new', 0, 7, 'beta'),
      row('free-tie', 0, 7, 'Alpha'),
      row('b', 0, 7, 'alpha'),
      row('unnamed', 0, 7, null),
      row('undated', 28, null),
      row('free-old', 6, 7),
    ];
    expect([...rows].sort(compareTrashDue).map((r) => r.id)).toEqual([
      'free-old',
      'undated',
      'unnamed',
      'b',
      'free-tie',
      'free-new',
      'pro-new',
    ]);
  });
});

describe('the days left, in words', () => {
  const HOUR = DAY / 24;
  const words = (hours: number, stay = 7) =>
    trashLeftWords(T0 + (hours - stay * 24) * HOUR, T0, T0 + hours * HOUR);

  it('rounds down, so it never says more than is left', () => {
    expect([0, 1, 23, 24, 25, 47, 49].map((h) => words(h))).toEqual([
      'Removed at the next clean-up',
      'Less than a day left',
      'Less than a day left',
      '1 day left',
      '1 day left',
      '1 day left',
      '2 days left',
    ]);
  });

  it('names the whole stay for the first half day', () => {
    expect(words(168)).toBe('7 days left');
    expect(words(167)).toBe('Under 7 days left');
    expect(words(156)).toBe('6 days left');
    expect(words(719, 30)).toBe('Under 30 days left');
    // A one day stay has no whole day to name.
    expect(words(23, 1)).toBe('Less than a day left');
  });

  it('counts nothing below zero, and 30 days without a date', () => {
    expect(trashCountdown(T0 - 40 * DAY, T0)).toEqual({ days: 0, under: false });
    expect(trashCountdown(T0, T0)).toEqual({ days: 30, under: false });
  });
});
