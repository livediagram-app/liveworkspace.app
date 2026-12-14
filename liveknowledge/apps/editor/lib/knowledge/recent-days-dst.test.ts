import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActivityEntry } from '@liveknowledge/api-schema';
import { groupRecentQuestions } from '../knowledge-ask/recent-questions';
import { recentGroups, shortWhen } from './recent-activity';

// docs/specs/030-knowledgebase/sidebar-views.md "Recent" and ask-ai.md's recent questions: the day groups are calendar
// days in the reader's zone, so a clock change (Sunday 29 March 2026 is 23 hours long in London) moves no row into
// the wrong day.
const at = (m: number, d: number, h: number, min = 0) => new Date(2026, m, d, h, min).getTime();
const entry = (id: string, when: number): ActivityEntry => ({
  id,
  tab: 't',
  title: 'Page',
  kind: 'saved',
  count: 1,
  at: when,
  actor: { name: 'Sam', agent: false },
  mine: false,
  trashed: false,
});

describe('day groups across a clock change', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('keeps the day before yesterday out of Yesterday', () => {
    vi.stubEnv('TZ', 'Europe/London');
    const now = at(2, 30, 0, 30); // Monday 30 March, 00:30
    const groups = recentGroups(
      [entry('sun', at(2, 29, 10)), entry('sat', at(2, 28, 23, 30))],
      now,
    );
    expect(groups.map((g) => [g.day, g.entries.map((e) => e.id)])).toEqual([
      ['Yesterday', ['sun']],
      ['This Week', ['sat']],
    ]);
  });

  it('keeps a day a week back out of This Week', () => {
    vi.stubEnv('TZ', 'Europe/London');
    const now = at(3, 1, 12); // Wednesday 1 April, noon
    const lastWednesday = at(2, 25, 23, 30);
    expect(shortWhen(lastWednesday, now)).toBe('25 Mar');
    expect(recentGroups([entry('w', lastWednesday)], now).map((g) => g.day)).toEqual(['Earlier']);
    expect(
      groupRecentQuestions([{ question: 'Old?', askedAt: lastWednesday }], now).map((g) => g.label),
    ).toEqual(['Earlier']);
  });
});
