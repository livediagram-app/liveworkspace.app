// Needs Attention's containers in urgency order, and how many of each wait (insights.md "A topic's page", Work
// Tracker 1703).
import { describe, expect, it } from 'vitest';
import { ATTENTION_KINDS, attentionKindOf, attentionKindTotal } from './attention-kinds';

describe('attention kinds', () => {
  it('runs most urgent first, each with its words', () => {
    expect(ATTENTION_KINDS.map((k) => k.title)).toEqual([
      'Pages That Disagree',
      'Waiting for Approval',
      'Suggested Edits',
      'Open Comments',
      'Open Questions',
    ]);
    expect(ATTENTION_KINDS.map((k) => k.short)).toEqual([
      'Disagree',
      'Approvals',
      'Edits',
      'Comments',
      'Questions',
    ]);
  });

  it('reads the address, All going nowhere', () => {
    expect(attentionKindOf('all')).toBeNull();
    expect(attentionKindOf('comments')).toBe('comments');
  });

  it('counts every one waiting, an older api’s missing lists as none', () => {
    const overview = {
      conflicts: [{}, {}],
      suggestions: [{}],
      questions: [{}, {}, {}],
      openComments: { total: 60, threads: [] },
      approvals: { total: 4, pages: [] },
    } as unknown as Parameters<typeof attentionKindTotal>[0];
    expect(ATTENTION_KINDS.map((k) => attentionKindTotal(overview, k.kind))).toEqual([
      2, 4, 1, 60, 3,
    ]);
    const older = { conflicts: [], suggestions: [], questions: [] };
    expect(attentionKindTotal(older, 'comments')).toBe(0);
    expect(attentionKindTotal(older, 'approvals')).toBe(0);
  });
});
