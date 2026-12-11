// The words of Needs Attention's open comments and waiting approvals (docs/specs/030-knowledgebase/insights.md "The
// cards", Work Tracker 1701).
import { describe, expect, it } from 'vitest';
import {
  approvalAsker,
  foundText,
  openedText,
  repliesText,
  suggestionWaitText,
  threadWriter,
  waitedAWeek,
  waitingText,
} from './attention-words';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 11, 12);

describe('attention words', () => {
  it('says how long a suggested edit has waited, and from when it is a week', () => {
    expect(suggestionWaitText(NOW - 1000, NOW)).toBe('Since today');
    expect(suggestionWaitText(NOW - DAY, NOW)).toBe('Waiting 1 day');
    expect(suggestionWaitText(NOW - 9 * DAY, NOW)).toBe('Waiting 9 days');
    expect(waitedAWeek(NOW - 6 * DAY - 1000, NOW)).toBe(false);
    expect(waitedAWeek(NOW - 7 * DAY, NOW)).toBe(true);
  });

  it('says when a pair of pages that disagree was found', () => {
    expect(foundText(NOW - 1000, NOW)).toBe('Found today');
    expect(foundText(NOW - DAY, NOW)).toBe('Found yesterday');
    expect(foundText(NOW - 9 * DAY, NOW)).toBe('Found 9 days ago');
  });

  it('says how long a thing has waited, in whole days', () => {
    expect(waitingText(NOW - 1000, NOW)).toBe('Waiting since today');
    expect(waitingText(NOW - DAY, NOW)).toBe('Waiting 1 day');
    expect(waitingText(NOW - 12 * DAY, NOW)).toBe('Waiting 12 days');
    // A clock behind the server's never waits below nought.
    expect(waitingText(NOW + DAY, NOW)).toBe('Waiting since today');
    expect(openedText(NOW, NOW)).toBe('Opened today');
    expect(openedText(NOW - DAY, NOW)).toBe('Opened yesterday');
    expect(openedText(NOW - 5 * DAY, NOW)).toBe('Opened 5 days ago');
    expect([0, 1, 3].map(repliesText)).toEqual(['No replies', '1 reply', '3 replies']);
  });

  it('names an agent as acting for its person, and nobody as Someone', () => {
    const thread = {
      tab: 't',
      title: 'T',
      id: 'i',
      line: 'l',
      author: 'Priya',
      createdAt: 1,
      replies: 0,
    };
    expect(threadWriter(thread)).toBe('Priya');
    expect(threadWriter({ ...thread, ai: true, agent: 'Claude' })).toBe('Claude for Priya');
    const approval = { tab: 't', title: 'T', requestedAt: 1 };
    expect(approvalAsker(approval)).toBe('Someone');
    expect(approvalAsker({ ...approval, by: { name: 'Thomas' } })).toBe('Thomas');
    expect(approvalAsker({ ...approval, by: { name: 'Thomas' }, agent: 'Claude' })).toBe(
      'Claude for Thomas',
    );
    expect(approvalAsker({ ...approval, agent: 'Claude' })).toBe('Claude');
  });
});
