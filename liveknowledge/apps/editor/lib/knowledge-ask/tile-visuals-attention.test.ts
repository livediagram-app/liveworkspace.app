// Needs Attention's three figure tiles in named rows (docs/specs/030-knowledgebase/insights.md "The figure tiles", Work
// Tracker 1704): the most asked questions by name, the pairs open longest, the edits by how long they have waited, and
// the words each tile says.
import { describe, expect, it } from 'vitest';
import type {
  KnowledgeConflict,
  KnowledgeQuestion,
  KnowledgeSuggestion,
} from '@liveknowledge/api-schema';
import {
  conflictRows,
  conflictsLine,
  conflictsSpoken,
  daysOpenText,
  questionRows,
  questionsLine,
  questionsSpoken,
  suggestionsLine,
  suggestionsSpoken,
  waitBuckets,
} from './tile-visuals';

const DAY = 86_400_000;
const NOW = 100 * DAY;
const question = (key: string, asked: number, byPeople: number, lastAt = 0): KnowledgeQuestion => ({
  key,
  question: `Q ${key}?`,
  asked,
  byPeople,
  agents: [],
  lastAt,
});
const side = (title: string) => ({
  passageId: title,
  tab: title,
  firstBlock: 'b',
  title,
  text: '',
  trust: 'verified' as const,
});
const conflict = (id: string, a: string, b: string, days: number): KnowledgeConflict => ({
  id,
  question: '',
  a: side(a),
  b: side(b),
  foundAt: NOW - days * DAY - 1000,
});
const suggestion = (id: string, days: number) =>
  ({ id, createdAt: NOW - days * DAY - 1000 }) as KnowledgeSuggestion;

describe('Open Questions', () => {
  it('names the three most asked, a tie the latest, people and agents apart, and counts the rest', () => {
    const asked = questionRows([
      question('a', 6, 6),
      question('b', 9, 3),
      question('c', 6, 1, 5),
      question('d', 2, 9),
      question('e', 1, 0),
    ]);
    expect(asked.rows.map((r) => [r.key, r.people, r.agents])).toEqual([
      ['b', 3, 6],
      ['c', 1, 5],
      ['a', 6, 0],
    ]);
    expect(asked.most).toBe(9);
    expect(asked.more).toBe(2);
    expect(questionsSpoken(asked.rows, asked.more)).toBe(
      'Most asked: Q b?, 9 asks; Q c?, 6; Q a?, 6; and 2 more.',
    );
    expect(questionRows([])).toEqual({ rows: [], most: 1, more: 0 });
    expect(questionsSpoken([], 0)).toBe('');
    // A count of people above the asks is held to the asks.
    expect(questionRows([question('d', 2, 9)]).rows[0]).toMatchObject({ people: 2, agents: 0 });
    expect(questionsSpoken(questionRows([question('x', 1, 1)]).rows, 0)).toBe(
      'Most asked: Q x?, 1 ask.',
    );
  });

  it('says the asks and the agents’ share', () => {
    expect(questionsLine([])).toBe('Every question answered');
    expect(questionsLine([question('a', 1, 1)])).toBe('Asked once, all by people');
    expect(questionsLine([question('a', 4, 0)])).toBe('Asked 4 times, all by agents');
    expect(questionsLine([question('a', 31, 16)])).toBe('Asked 31 times, 15 by agents');
  });
});

describe('Pages That Disagree', () => {
  it('names the three pairs open longest, amber from a week, and counts the rest', () => {
    const pairs = conflictRows(
      [
        conflict('c1', 'Holiday Allowance', 'Onboarding', 4),
        conflict('c2', 'Refund Policy', 'Expense Rules', 9),
        conflict('c3', 'API Rate Limits', 'Pro Plan', 1),
        conflict('c4', 'A', 'B', 0),
      ],
      NOW,
    );
    expect(pairs.rows.map((r) => [r.a, r.b, r.days, r.old])).toEqual([
      ['Refund Policy', 'Expense Rules', 9, true],
      ['Holiday Allowance', 'Onboarding', 4, false],
      ['API Rate Limits', 'Pro Plan', 1, false],
    ]);
    expect(pairs.more).toBe(1);
    expect(conflictsSpoken(pairs.rows, pairs.more)).toBe(
      'Open longest: Refund Policy and Expense Rules, 9 days; Holiday Allowance and Onboarding, 4 days; API Rate Limits and Pro Plan, 1 day; and 1 more.',
    );
    expect(conflictsSpoken([], 0)).toBe('');
    expect(conflictRows([{ ...conflict('u', '', '', 0) }], NOW).rows[0]).toMatchObject({
      a: 'Untitled Page',
      b: 'Untitled Page',
    });
    expect([0, 1, 9].map(daysOpenText)).toEqual(['Today', '1 day', '9 days']);
  });

  it('says how long the oldest has been open', () => {
    expect(conflictsLine([], NOW)).toBe('None found');
    expect(conflictsLine([conflict('a', 'A', 'B', 2)], NOW)).toBe('Found 2 days ago');
    expect(conflictsLine([conflict('a', 'A', 'B', 1)], NOW)).toBe('Found yesterday');
    expect(conflictsLine([conflict('a', 'A', 'B', 9), conflict('b', 'C', 'D', 1)], NOW)).toBe(
      'Oldest open 9 days',
    );
    expect(conflictsLine([conflict('a', 'A', 'B', 0), conflict('b', 'C', 'D', 0)], NOW)).toBe(
      'Oldest found today',
    );
  });
});

describe('Suggested Edits', () => {
  it('counts the edits waiting since today, this week, and a week or more', () => {
    const buckets = waitBuckets(
      [0, 0, 2, 3, 6, 7, 30].map((days, at) => suggestion(`s${at}`, days)),
      NOW,
    );
    expect(buckets).toEqual({ today: 2, week: 3, older: 2 });
    expect(suggestionsSpoken(buckets)).toBe('Waiting today: 2; this week: 3; a week or more: 2.');
    expect(suggestionsSpoken({ today: 0, week: 0, older: 0 })).toBe('');
  });

  it('says the oldest wait', () => {
    expect(suggestionsLine([], NOW)).toBe('None waiting');
    expect(suggestionsLine([suggestion('a', 3)], NOW)).toBe('Waiting 3 days');
    expect(suggestionsLine([suggestion('a', 0)], NOW)).toBe('Waiting since today');
    expect(suggestionsLine([suggestion('a', 9), suggestion('b', 1)], NOW)).toBe(
      'Oldest waits 9 days',
    );
  });
});
