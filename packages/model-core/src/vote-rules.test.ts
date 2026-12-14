import { describe, expect, it } from 'vitest';
import {
  canCastVote,
  dotsOn,
  voteHidesTallies,
  votesSpentBy,
  type VoteRulesVote,
} from './vote-rules';

// docs/specs/012-collaboration/session-tools.md: the dot vote's casting rules, shared by every product with a vote.

const vote = (over: Partial<VoteRulesVote> = {}): VoteRulesVote => ({
  active: true,
  revealed: false,
  votesPerPerson: 3,
  votes: { a: ['me', 'you'], b: ['me'] },
  ...over,
});

describe('voteHidesTallies', () => {
  it('hides others’ dots only while hide counts is on and the results are not shown', () => {
    expect(voteHidesTallies(null)).toBe(false);
    expect(voteHidesTallies(undefined)).toBe(false);
    expect(voteHidesTallies(vote())).toBe(false);
    expect(voteHidesTallies(vote({ hideCounts: true }))).toBe(true);
    expect(voteHidesTallies(vote({ hideCounts: true, revealed: true }))).toBe(false);
  });
});

describe('votesSpentBy', () => {
  it('counts a participant’s dots across every key', () => {
    expect(votesSpentBy(vote(), 'me')).toBe(2);
    expect(votesSpentBy(vote(), 'you')).toBe(1);
    expect(votesSpentBy(vote(), 'nobody')).toBe(0);
  });
});

describe('canCastVote', () => {
  it('says no once casting closes or the budget is spent', () => {
    expect(canCastVote(vote(), 'me', 'a')).toBe(true);
    expect(canCastVote(vote({ active: false }), 'me', 'a')).toBe(false);
    expect(canCastVote(vote({ votesPerPerson: 2 }), 'me', 'a')).toBe(false);
  });

  it('keeps one dot per key on a one-per-element vote', () => {
    expect(canCastVote(vote({ onePerElement: true }), 'me', 'a')).toBe(false);
    expect(canCastVote(vote({ onePerElement: true }), 'me', 'c')).toBe(true);
  });

  it('refuses a blank element only on a text-only vote', () => {
    expect(canCastVote(vote({ onlyWithText: true }), 'me', 'a', false)).toBe(false);
    expect(canCastVote(vote({ onlyWithText: true }), 'me', 'a', true)).toBe(true);
    expect(canCastVote(vote(), 'me', 'a', false)).toBe(true);
  });
});

// "A key holds only its own dots": an element id is any text, so a key spelled like a built-in of every object reads
// as no dots, never as the built-in (reading through once threw in every editor in the room).
describe('dotsOn', () => {
  it("reads a key's own dots, and none for a key spelled like an object built-in", () => {
    expect(dotsOn(vote().votes, 'a')).toEqual(['me', 'you']);
    expect(dotsOn(vote().votes, 'c')).toEqual([]);
    for (const key of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf']) {
      expect(dotsOn(vote().votes, key), key).toEqual([]);
      expect(canCastVote(vote({ onePerElement: true }), 'me', key), key).toBe(true);
    }
    const own = JSON.parse(
      '{"__proto__":["me"],"toString":["you"],"x":"no list"}',
    ) as VoteRulesVote['votes'];
    expect(dotsOn(own, '__proto__')).toEqual(['me']);
    expect(dotsOn(own, 'toString')).toEqual(['you']);
    expect(dotsOn(own, 'x')).toEqual([]);
  });
});
