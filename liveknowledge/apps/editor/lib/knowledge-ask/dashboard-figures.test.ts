// Insights' figures and Needs Attention's order (docs/specs/030-knowledgebase/blueprints/insights-ui.md
// "The dashboard").
import { describe, expect, it } from 'vitest';
import type { KnowledgeConflict, KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import {
  agentsLine,
  attentionItems,
  dashboardFigures,
  readersText,
  readsSparkLabel,
} from './dashboard-figures';

const side = {
  passageId: 'x',
  tab: 't',
  firstBlock: 'b',
  title: 'T',
  text: 'x',
  trust: 'verified' as const,
};
const conflict = (id: string, foundAt: number): KnowledgeConflict => ({
  id,
  question: id,
  a: side,
  b: side,
  foundAt,
});
const base: KnowledgeOverviewResponse = {
  agents: [],
  questions: [
    { key: 'a', question: 'a', asked: 2, byPeople: 2, agents: [], lastAt: 1 },
    { key: 'b', question: 'b', asked: 5, byPeople: 5, agents: [], lastAt: 1 },
    { key: 'c', question: 'c', asked: 2, byPeople: 2, agents: [], lastAt: 9 },
  ],
  conflicts: [conflict('old', 1), conflict('new', 2)],
  suggestions: [],
  context: { budget: 8000, used: 0, pages: [] },
  health: { verified: 199, reviewDue: 0, neverVerified: 1, total: 200 },
  reviewEvery: 90,
  hasKey: true,
  hasAi: true,
  reviewEmails: { available: false },
  reads: { days: [], mostRead: [] },
};

describe('dashboardFigures', () => {
  it('never rounds one page unverified up to 100%, and has no share without pages', () => {
    expect(dashboardFigures(base).verifiedShare).toBe(99);
    expect(
      dashboardFigures({
        ...base,
        health: { verified: 0, reviewDue: 0, neverVerified: 0, total: 0 },
      }).verifiedShare,
    ).toBeNull();
  });

  it('counts the week from the last seven days and every ask', () => {
    const days = Array.from({ length: 14 }, (_, at) => ({ day: `d${at}`, people: 1, agents: 2 }));
    const figures = dashboardFigures({ ...base, reads: { days, mostRead: [] } });
    expect(figures.readsWeek).toEqual({ people: 7, agents: 14, total: 21 });
    expect(figures.asks).toBe(9);
    expect(figures.conflicts).toBe(2);
  });
});

describe('attentionItems', () => {
  it('puts conflicts first, newest first, then questions by asks and then by when', () => {
    expect(attentionItems(base, 'all').map((item) => item.id)).toEqual([
      'conflict:new',
      'conflict:old',
      'question:b',
      'question:c',
      'question:a',
    ]);
    expect(attentionItems(base, 'suggestions')).toEqual([]);
    expect(attentionItems(base, 'conflicts')).toHaveLength(2);
    // An older api has no comments or approvals: none, and no count.
    expect(attentionItems(base, 'comments')).toEqual([]);
    expect(dashboardFigures(base)).toMatchObject({ comments: 0, approvals: 0 });
  });

  // Work Tracker 1701: a waiting approval after the conflicts (a person waits), open comments the oldest first after
  // the suggested edits, each kind a block of its own.
  it('orders waiting approvals and open comments by urgency, each the longest waiting first', () => {
    const thread = (id: string, createdAt: number) => ({
      tab: 't',
      title: 'T',
      id,
      line: id,
      author: 'A',
      createdAt,
      replies: 0,
    });
    const withMore: KnowledgeOverviewResponse = {
      ...base,
      questions: [base.questions[1]!],
      suggestions: [
        {
          id: 's',
          tab: 't',
          title: 'T',
          agent: 'A',
          reason: 'r',
          summary: 'r',
          kind: 'append',
          before: '',
          after: 'x',
          createdAt: 1,
        },
      ],
      openComments: { total: 70, threads: [thread('late', 9), thread('early', 2)] },
      approvals: {
        total: 2,
        pages: [
          { tab: 'b', title: 'B', requestedAt: 5 },
          { tab: 'a', title: 'A', requestedAt: 3 },
        ],
      },
    };
    expect(attentionItems(withMore, 'all').map((item) => item.id)).toEqual([
      'conflict:new',
      'conflict:old',
      'approval:a',
      'approval:b',
      'suggestion:s',
      'comment:t:early',
      'comment:t:late',
      'question:b',
    ]);
    expect(attentionItems(withMore, 'comments')).toHaveLength(2);
    expect(attentionItems(withMore, 'approvals').map((item) => item.kind)).toEqual([
      'approval',
      'approval',
    ]);
    expect(dashboardFigures(withMore)).toMatchObject({ comments: 70, approvals: 2 });
  });
});

describe('words', () => {
  it('says reads, people and agents apart, and the sparkline', () => {
    expect(readersText(1, 1)).toBe('1 read by people, 1 by agents');
    expect(readersText(1200, 0)).toBe('1,200 reads by people, 0 by agents');
    expect(readsSparkLabel([{ day: 'd', people: 3, agents: 1 }])).toBe(
      'Reads by day over the last 1 days: 3 by people, 1 by agents.',
    );
  });
});

describe('agentsLine', () => {
  it('says "all read and suggest" only when every agent suggests, and counts the read-only ones', () => {
    expect(agentsLine({ agents: 0, writers: 0, readers: 0 })).toBe('No agents connected yet');
    expect(agentsLine({ agents: 2, writers: 0, readers: 0 })).toBe(
      'connected in 30 days, all read and suggest',
    );
    expect(agentsLine({ agents: 2, writers: 0, readers: 2 })).toBe(
      'connected in 30 days, all read only',
    );
    expect(agentsLine({ agents: 3, writers: 0, readers: 1 })).toBe(
      'connected in 30 days, 1 read only',
    );
    expect(agentsLine({ agents: 3, writers: 2, readers: 1 })).toBe(
      'connected in 30 days, 2 may write, 1 read only',
    );
    expect(agentsLine({ agents: 2, writers: 2, readers: 0 })).toBe(
      'connected in 30 days, 2 may write',
    );
  });

  it('counts an agent with no scopes, known only by its reads, as reading only', () => {
    const agents = [
      { id: 'a', name: 'CLI', readsThisWeek: 1, topPages: [] },
      { id: 'b', name: 'T', scopes: ['read' as const], readsThisWeek: 0, topPages: [] },
      {
        id: 'c',
        name: 'S',
        scopes: ['read' as const, 'suggest' as const],
        readsThisWeek: 0,
        topPages: [],
      },
    ];
    expect(dashboardFigures({ ...base, agents })).toMatchObject({
      agents: 3,
      writers: 0,
      readers: 2,
    });
  });
});
