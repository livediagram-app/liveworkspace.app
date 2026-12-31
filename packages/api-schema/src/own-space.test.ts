import { describe, expect, it } from 'vitest';
import { isGuestSpace, otherSpaces, ownSpaceIdOf, ownSpaceOf, teamIdSeenBy } from './own-space';

const own = { id: 'my_user_ada', own: true as const };
const garden = { id: 'garden' };

describe('someone’s own space', () => {
  it('is the one their claim says is theirs, else the one their files are in before they convert', () => {
    expect(ownSpaceIdOf('user_ada', [garden, { id: 'new', own: true }])).toBe('new');
    expect(ownSpaceIdOf('user_ada', [garden])).toBe('my_user_ada');
    expect(ownSpaceIdOf('user_ada', null)).toBe('my_user_ada');
  });

  it('is answered by its name, or as none before they convert', () => {
    const named = { ...own, name: 'Ada’s Space', role: 'admin' };
    expect(ownSpaceOf([{ id: 'garden', name: 'Garden' }, named])).toEqual({
      id: 'my_user_ada',
      name: 'Ada’s Space',
    });
    expect(ownSpaceOf([{ id: 'my_user_bea', name: 'Bea’s Space' }])).toBeNull();
    expect(ownSpaceOf(null)).toBeNull();
  });

  it('is left out of the others', () => {
    expect(otherSpaces([own, garden])).toEqual([garden]);
    expect(otherSpaces(null)).toEqual([]);
  });
});

it('knows a guest’s space', () => {
  expect(isGuestSpace('my_guest_1')).toBe(true);
  for (const id of ['my_user_ada', 'garden', null]) expect(isGuestSpace(id)).toBe(false);
});

describe('the space an answer names', () => {
  const file = { ownerId: 'user_ada', teamId: 'my_user_ada' };

  it('is none for a file in the reader’s own, converted or not', () => {
    expect(teamIdSeenBy(file, 'user_ada', [own])).toBeNull();
    expect(teamIdSeenBy({ ...file, teamId: null }, 'user_ada', [])).toBeNull();
    expect(teamIdSeenBy({ ...file, teamId: 'my_guest_1' }, 'guest_1', null)).toBeNull();
  });

  it('is named to anyone else, the person it was made for among them once it is not theirs', () => {
    expect(teamIdSeenBy(file, 'user_bea', [{ id: 'my_user_ada' }])).toBe('my_user_ada');
    expect(teamIdSeenBy(file, 'user_ada', [{ id: 'new', own: true }])).toBe('my_user_ada');
    expect(teamIdSeenBy(file, null, null)).toBe('my_user_ada');
    expect(teamIdSeenBy({ ...file, teamId: 'garden' }, 'user_ada', [own, garden])).toBe('garden');
  });
});
