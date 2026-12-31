import { describe, expect, it } from 'vitest';
import { itemScopeOf, sameItemScope } from './item-scope';

// one-explorer-contracts.md "A shared tab stays in one scope": the one rule a shared tab and a Card field across
// plans keep to.
describe('sameItemScope', () => {
  it('is the same team, or the same known owner of two personal items', () => {
    expect(sameItemScope({ team: 'T', owner: 'a' }, { team: 'T', owner: 'b' })).toBe(true);
    expect(sameItemScope({ team: 'T', owner: 'a' }, { team: 'U', owner: 'a' })).toBe(false);
    expect(sameItemScope({ team: null, owner: 'a' }, { team: 'T', owner: 'a' })).toBe(false);
    expect(sameItemScope({ team: null, owner: 'a' }, { team: null, owner: 'a' })).toBe(true);
    expect(sameItemScope({ team: null, owner: 'a' }, { team: null, owner: 'b' })).toBe(false);
    expect(sameItemScope({ team: null, owner: null }, { team: null, owner: null })).toBe(false);
    expect(sameItemScope(undefined, { team: null, owner: 'a' })).toBe(false);
  });

  it('is a person’s own space by either of its names, and never by somebody else’s', () => {
    const old = { team: null, owner: 'user_ada' };
    const named = { team: 'my_user_ada', owner: 'user_ada' };
    const others = { team: 'my_user_ada', owner: 'user_bea' };
    for (const other of [old, named, others]) {
      expect(sameItemScope(old, other)).toBe(true);
      expect(sameItemScope(other, named)).toBe(true);
    }
    // Bea's own file is in her space, not the one she made another in.
    expect(sameItemScope({ team: null, owner: 'user_bea' }, others)).toBe(false);
    expect(
      sameItemScope({ team: null, owner: 'guest_g' }, { team: 'my_guest_g', owner: 'guest_g' }),
    ).toBe(true);
  });
});

describe('itemScopeOf', () => {
  it('reads an index item’s team and owner, an empty or absent owner as not known', () => {
    expect(itemScopeOf({ teamId: 'T', ownerId: 'a' })).toEqual({ team: 'T', owner: 'a' });
    expect(itemScopeOf({ teamId: null, ownerId: 'a' })).toEqual({ team: null, owner: 'a' });
    expect(itemScopeOf({ ownerId: '' })).toEqual({ team: null, owner: null });
    expect(itemScopeOf({})).toEqual({ team: null, owner: null });
  });
});
