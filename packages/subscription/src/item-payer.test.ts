import { describe, expect, it } from 'vitest';
import { GUEST_LIMITS, guestLimit, itemPayer, itemPayerScope } from './item-payer';
import { limitsFor } from './tiers';

describe('who pays for an item', () => {
  it("is the team for a team's item, whoever made it", () => {
    expect(itemPayer({ owner: 'user_ada', team: 'team_1' })).toEqual({
      kind: 'owner',
      scope: 't:team_1',
    });
    expect(itemPayerScope({ team: 'team_1' })).toBe('t:team_1');
  });

  it('is the space made for a signed-in person, for an item of theirs that names none, as for one that does', () => {
    expect(itemPayer({ owner: 'user_ada', team: null })).toEqual({
      kind: 'owner',
      scope: 't:my_user_ada',
    });
    expect(itemPayerScope({ owner: 'user_ada' })).toBe('t:my_user_ada');
    // Named by the space it is in, whoever made it there: never by a person, whose own space may be another by now.
    expect(itemPayerScope({ owner: 'user_ada', team: 'my_user_ada' })).toBe('t:my_user_ada');
    expect(itemPayerScope({ owner: 'user_bea', team: 'my_user_ada' })).toBe('t:my_user_ada');
  });

  it('is never a scope for a guest, so no fresh guest id gets an allowance of its own', () => {
    for (const owner of ['guest_abc', 'guest_', 'ada', 'link:abc', 'USER_ada']) {
      expect(itemPayer({ owner, team: null })).toEqual({ kind: 'guest' });
      expect(itemPayerScope({ owner })).toBeNull();
    }
  });

  it('is a guest for anything of a guest’s, or in a guest’s space, before its team is read', () => {
    for (const head of [
      { owner: 'guest_1', team: 'my_guest_1' },
      { owner: 'guest_1', team: 'team_1' },
      { owner: 'user_ada', team: 'my_guest_1' },
      { team: 'my_guest_1' },
    ]) {
      expect(itemPayer(head)).toEqual({ kind: 'guest' });
      expect(itemPayerScope(head)).toBeNull();
    }
  });

  it('is nobody for a head that names no owner, or one no scope can hold', () => {
    for (const head of [{}, { owner: null, team: null }, { owner: '', team: '' }]) {
      expect(itemPayer(head)).toEqual({ kind: 'nobody' });
      expect(itemPayerScope(head)).toBeNull();
    }
    expect(itemPayer({ owner: 'user_a b' })).toEqual({ kind: 'nobody' });
    expect(itemPayer({ team: 'a b' })).toEqual({ kind: 'nobody' });
  });

  it("gives a guest's item Free's limits", () => {
    expect(GUEST_LIMITS).toEqual(limitsFor('free'));
    expect(guestLimit('callMinutesPerMonth')).toBe(limitsFor('free').callMinutesPerMonth);
  });
});
