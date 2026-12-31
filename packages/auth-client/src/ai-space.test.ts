// The space an item's AI runs in (liveworkspace/docs/specs/003-accounts/ai-keys.md "Which space: the item's, never the
// caller's").
import { describe, expect, it } from 'vitest';
import { aiSpaceOf, UNCONFIRMED_SPACE } from './ai-space';

describe('aiSpaceOf', () => {
  it('is the space the grant says, whatever the page says', () => {
    expect(aiSpaceOf({ owner: 'user_ada', team: 'team_1' }, 'team_2')).toBe('team_1');
    expect(aiSpaceOf({ owner: 'user_ada', team: null }, 'team_2')).toBe('my_user_ada');
    // An item shared by link from someone's My Work is in theirs, never the caller's.
    expect(aiSpaceOf({ owner: 'user_bea', team: null })).toBe('my_user_bea');
  });

  it('is no space for a guest’s item, one with no owner named, or no item', () => {
    expect(aiSpaceOf({ owner: 'guest_1', team: null })).toBeNull();
    expect(aiSpaceOf({ team: null })).toBeNull();
    expect(aiSpaceOf(null)).toBeNull();
    expect(aiSpaceOf(null, '')).toBeNull();
    expect(aiSpaceOf(null, 7)).toBeNull();
  });

  it('is unconfirmed when the page names a team and no grant says so', () => {
    expect(aiSpaceOf(null, 'team_1')).toBe(UNCONFIRMED_SPACE);
    expect(aiSpaceOf(new Response(null, { status: 409 }), 'team_1')).toBe(UNCONFIRMED_SPACE);
  });
});
