import { afterEach, describe, expect, it } from 'vitest';
import {
  forgetSpaces,
  isOwnSpace,
  isSharedSpace,
  listedSpaceId,
  ownSpaceName,
  sayOwnSpaceName,
  saySpaces,
  sayTokenOwnSpace,
  spacesHere,
} from './own-space';

const ada = { id: 'my_user_ada', name: 'Ada’s Space', role: 'admin' as const };
const list = (members: number, over = {}) => ({
  own: { ...ada, converted: true, ...over },
  members,
  alone: new Set<string>(),
  myWorksOf: new Set<string>(),
});

describe('the reader’s own space', () => {
  afterEach(forgetSpaces);

  it('is My Work until something names it, and for a guest', () => {
    expect(ownSpaceName()).toBe('My Work');
    sayTokenOwnSpace(null);
    expect(ownSpaceName()).toBe('My Work');
    expect(isSharedSpace(spacesHere(), null)).toBe(false);
  });

  it('takes its name from the token, then from the list, which an older token never undoes', () => {
    sayTokenOwnSpace(ada);
    expect(ownSpaceName()).toBe('Ada’s Space');
    saySpaces(list(1, { name: 'Studio' }));
    sayTokenOwnSpace(ada);
    expect(ownSpaceName()).toBe('Studio');
    sayOwnSpaceName(ada.id, 'Workshop');
    expect(ownSpaceName()).toBe('Workshop');
  });

  it('follows a token that names another space: they were removed from the first', () => {
    saySpaces(list(3));
    sayTokenOwnSpace({ id: 'space_new', name: 'My Space', role: 'admin' });
    expect(spacesHere()).toMatchObject({ own: { id: 'space_new' }, members: null });
    expect(isSharedSpace(spacesHere(), null)).toBe(false);
  });

  it('is private with one person in it and shared with more, by null or by its id', () => {
    saySpaces(list(1));
    for (const id of [null, ada.id]) {
      expect(isOwnSpace(spacesHere(), id)).toBe(true);
      expect(isSharedSpace(spacesHere(), id)).toBe(false);
    }
    saySpaces(list(2));
    for (const id of [null, ada.id]) expect(isSharedSpace(spacesHere(), id)).toBe(true);
  });

  it('says a shared My Work that isn’t converted is shared, under its old name', () => {
    saySpaces(list(2, { name: 'My Work', converted: false }));
    expect(ownSpaceName()).toBe('My Work');
    expect(isSharedSpace(spacesHere(), null)).toBe(true);
  });

  it('takes another space as shared, unless the reader is alone in it', () => {
    expect(isSharedSpace(spacesHere(), 'team_1')).toBe(true);
    saySpaces({ ...list(1), alone: new Set(['team_1']) });
    expect(isSharedSpace(spacesHere(), 'team_1')).toBe(false);
    expect(isSharedSpace(spacesHere(), 'team_2')).toBe(true);
  });

  it('puts everybody’s files in the reader’s own space together, and nobody else’s', () => {
    const mine = { teamId: null, ownerId: 'user_ada', sharedVia: null };
    const theirs = { ...mine, ownerId: 'user_bea' };
    expect([mine, theirs].map(listedSpaceId)).toEqual([null, null]);
    saySpaces({ ...list(2), myWorksOf: new Set(['user_cy']) });
    expect([mine, theirs].map(listedSpaceId)).toEqual([ada.id, ada.id]);
    expect(listedSpaceId({ ...theirs, sharedVia: 'code' })).toBeNull();
    expect(listedSpaceId({ ...mine, ownerId: 'user_cy' })).toBeNull();
    expect(listedSpaceId({ ...theirs, teamId: 'team_1' })).toBe('team_1');
  });
});
