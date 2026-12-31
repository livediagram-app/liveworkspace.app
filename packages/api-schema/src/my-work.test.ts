import { describe, expect, it } from 'vitest';
import { itemSpaceId, myWorkId, myWorkOwner } from './my-work';

describe('My Work ids', () => {
  it('names its owner and back', () => {
    expect(myWorkId('user_1')).toBe('my_user_1');
    expect(myWorkOwner('my_user_1')).toBe('user_1');
  });

  it('is nobody’s for any other space, or none', () => {
    for (const id of ['team_1', 'my_', '', null, undefined]) expect(myWorkOwner(id)).toBeNull();
  });
});

describe('itemSpaceId', () => {
  it('is the item’s team, else its owner’s My Work, else none', () => {
    expect(itemSpaceId({ ownerId: 'user_ada', teamId: 'team_1' })).toBe('team_1');
    expect(itemSpaceId({ ownerId: 'user_ada', teamId: null })).toBe('my_user_ada');
    expect(itemSpaceId({ ownerId: 'guest_1', teamId: null })).toBeNull();
    expect(itemSpaceId({})).toBeNull();
  });
});
