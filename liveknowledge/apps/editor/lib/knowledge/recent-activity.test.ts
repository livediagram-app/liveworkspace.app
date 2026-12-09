import { describe, expect, it } from 'vitest';
import type { ActivityEntry } from '@liveknowledge/api-schema';
import {
  activityLine,
  mergeActivity,
  recentFilterKeeps,
  recentGroups,
  shortWhen,
} from './recent-activity';

// docs/specs/030-knowledgebase/sidebar-views.md "Recent".
const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m, d, h, min).getTime();
const NOW = at(2026, 11, 9, 15); // Wednesday 9 December, 15:00
const entry = (id: string, when: number, over: Partial<ActivityEntry> = {}): ActivityEntry => ({
  id,
  tab: 't',
  title: 'Page',
  kind: 'saved',
  count: 1,
  at: when,
  actor: { name: 'Sam', agent: false },
  mine: false,
  trashed: false,
  ...over,
});

describe('Recent', () => {
  it('says what happened', () => {
    expect(activityLine({ kind: 'saved', count: 1 })).toBe('Edited');
    expect(activityLine({ kind: 'saved', count: 4 })).toBe('Edited 4 times');
    expect(activityLine({ kind: 'suggested', count: 2 })).toBe('Suggested 2 edits');
    expect(activityLine({ kind: 'deleted', count: 1 })).toBe('Moved to the Trash');
  });

  it('says when in a few characters', () => {
    expect(shortWhen(NOW - 20_000, NOW)).toBe('now');
    expect(shortWhen(NOW - 10 * 60_000, NOW)).toBe('10m');
    expect(shortWhen(NOW - 3 * 3_600_000, NOW)).toBe('3h');
    expect(shortWhen(at(2026, 11, 7), NOW)).toBe('Mon');
    expect(shortWhen(at(2026, 10, 4), NOW)).toBe('4 Nov');
  });

  it('groups by day, newest first', () => {
    const groups = recentGroups(
      [
        entry('1', NOW - 60_000),
        entry('2', at(2026, 11, 8, 23)),
        entry('3', at(2026, 11, 6)),
        entry('4', at(2026, 10, 20)),
      ],
      NOW,
    );
    expect(groups.map((g) => [g.day, g.entries.length])).toEqual([
      ['Today', 1],
      ['Yesterday', 1],
      ['This Week', 1],
      ['Earlier', 1],
    ]);
  });

  it('filters by who, and a newer read replaces a folded row and adds to the top', () => {
    const agent = entry('a', NOW, { actor: { name: 'Coding Agent', agent: true } });
    const mine = entry('m', NOW, { mine: true });
    expect(recentFilterKeeps('agents', agent)).toBe(true);
    expect(recentFilterKeeps('people', agent)).toBe(false);
    expect(recentFilterKeeps('me', mine)).toBe(true);
    const held = [entry('2', NOW - 5000), entry('1', NOW - 9000)];
    const merged = mergeActivity([entry('3', NOW), entry('2', NOW - 1000, { count: 2 })], held);
    expect(merged.map((e) => [e.id, e.count])).toEqual([
      ['3', 1],
      ['2', 2],
      ['1', 1],
    ]);
  });
});

describe('initialOf', () => {
  it('gives a person two initials and an agent one', async () => {
    const { initialOf } = await import('./recent-activity');
    expect(initialOf('Olu Adeyemi')).toBe('OA');
    expect(initialOf('priya')).toBe('P');
    expect(initialOf('Coding Agent', true)).toBe('C');
  });
});
