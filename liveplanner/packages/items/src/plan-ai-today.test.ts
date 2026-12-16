// docs/specs/026-plan/plan-ai.md "What the AI is sent and what it may answer" (Work Tracker 1891): the ask names the
// person's today in their time zone and what overdue means against it, and a board's bulk ask reaches every card.
import { describe, expect, it } from 'vitest';
import { planAiDay, planAiRequest, planAiToday, planAiTodayRule, type PlanAiAsk } from './plan-ai';

const ASK: PlanAiAsk = {
  kind: 'board',
  tabName: 'Kanban',
  tab: 'Columns, left to right: To Do, Done (done)\n- WI-3 Launch | Due: 2026-12-16',
  instruction: 'What is overdue?',
  role: 'edit',
};
const systemOf = (ask: PlanAiAsk) => planAiRequest(ask).messages[0]!.content;
// 11 December 2026, 23:30 UTC: already the 12th in Sydney.
const NOW = Date.UTC(2026, 11, 11, 23, 30);

describe('the date Plan AI is given', () => {
  it('names today in words and as written, in the person’s zone, and judges overdue against it', () => {
    const rule = systemOf({ ...ASK, today: { day: '2026-12-11', timeZone: 'Europe/London' } });
    expect(rule).toContain(
      "Today is Friday 11 December 2026 (2026-12-11) in the person's time zone (Europe/London).",
    );
    expect(rule).toContain('a card is overdue only when its Due is before today');
    expect(rule).toContain('a card due today or later is not overdue');
  });

  it('says no date when the ask carries none, and none for a day that is not one', () => {
    expect(systemOf(ASK)).not.toContain('Today is');
    expect(planAiTodayRule({ day: '2026-02-31' })).toBe('');
    expect(planAiTodayRule({ day: '2026-12-11' })).toBe(
      'Today is Friday 11 December 2026 (2026-12-11). Judge every date against today: a card is overdue only when ' +
        'its Due is before today and it is not in a done column; a card due today or later is not overdue.',
    );
  });

  it('reads only real days', () => {
    expect(planAiDay('2026-12-11')?.getTime()).toBe(Date.UTC(2026, 11, 11));
    for (const bad of ['2026-13-01', '2026-02-29', '11/12/2026', '2026-12-1', 20261211, null])
      expect(planAiDay(bad)).toBeNull();
  });

  it('keeps the person’s day when it is within a day of the api’s, else the api’s own', () => {
    expect(planAiToday('2026-12-12', 'Australia/Sydney', NOW)).toEqual({
      day: '2026-12-12',
      timeZone: 'Australia/Sydney',
    });
    expect(planAiToday('2026-12-10', 'America/Los_Angeles', NOW)).toEqual({
      day: '2026-12-10',
      timeZone: 'America/Los_Angeles',
    });
    // A clock a week out, or no day at all, gives the api's UTC date and no zone.
    expect(planAiToday('2026-12-04', 'Europe/London', NOW)).toEqual({ day: '2026-12-11' });
    expect(planAiToday(undefined, undefined, NOW)).toEqual({ day: '2026-12-11' });
  });

  it('leaves out a zone Intl cannot read', () => {
    expect(planAiToday('2026-12-11', 'Mars/Olympus', NOW)).toEqual({ day: '2026-12-11' });
    expect(planAiToday('2026-12-11', 'x'.repeat(65), NOW)).toEqual({ day: '2026-12-11' });
    expect(planAiToday('2026-12-11', 42, NOW)).toEqual({ day: '2026-12-11' });
  });
});

describe('a bulk ask over a board', () => {
  it('asks for a change on each matching card, and names the cards it could not reach', () => {
    const rule = systemOf(ASK);
    expect(rule).toContain('make a change for each that matches, missing none');
    expect(rule).toContain('a card the tab marks Unassigned has no assignee');
    expect(rule).toContain('name in "reply" the cards you could not reach');
  });

  it('is a board’s alone', () => {
    expect(systemOf({ ...ASK, kind: 'sheet' })).not.toContain('missing none');
  });
});
