import { describe, expect, it, vi } from 'vitest';
import type { GalleryTeamClaim } from './team-gallery';
import {
  galleryKey,
  isBareOwner,
  isOwnPicture,
  ownsPicture,
  personOfGallery,
  sameGallery,
} from './one-gallery';

// A person's own space has one gallery under two names (media.md "A person's own space").

describe('one gallery, two names', () => {
  it('is the same whichever way round it is asked', () => {
    expect(galleryKey('user_a')).toBe('team:my_user_a');
    expect(galleryKey('team:my_user_a')).toBe('team:my_user_a');
    expect(sameGallery('user_a', 'team:my_user_a')).toBe(true);
    expect(sameGallery('team:my_user_a', 'user_a')).toBe(true);
    expect(sameGallery('user_a', 'user_a')).toBe(true);
  });

  it('is nobody else’s', () => {
    for (const other of ['user_b', 'team:my_user_b', 'team:user_a', 'guest:user_a', 'left:user_a'])
      expect(sameGallery('user_a', other), other).toBe(false);
    for (const none of ['', null, undefined]) {
      expect(sameGallery(none, none)).toBe(false);
      expect(sameGallery(none, 'user_a')).toBe(false);
    }
  });

  it('names the account it was made for, and none for any other gallery', () => {
    expect(personOfGallery('user_a')).toBe('user_a');
    expect(personOfGallery('team:my_user_a')).toBe('user_a');
    for (const other of ['team:t1', 'team:my_guest_1', 'guest:abc', 'left:user_a', 'team:', ''])
      expect(personOfGallery(other), other).toBeNull();
    expect(isBareOwner('')).toBe(false);
  });

  it('is somebody’s own by what their claim says, never by its id alone', async () => {
    const made = 'team:my_user_a';
    const is = (owner: string, claims: GalleryTeamClaim[] | null) =>
      isOwnPicture(owner, 'user_a', claims);
    // What is theirs alone always is.
    expect(is('user_a', null)).toBe(true);
    // Not converted, as far as anyone has said: both names.
    for (const claims of [null, [], [{ id: 't1' }], [{ id: 'my_user_a' }]])
      expect(is(made, claims)).toBe(true);
    // Converted, and in it.
    expect(is(made, [{ id: 'my_user_a', own: true }])).toBe(true);
    // Taken out of it: the space they have now is theirs, and the first is not.
    const moved: GalleryTeamClaim[] = [{ id: 'new', own: true }, { id: 't1' }];
    expect(is(made, moved)).toBe(false);
    expect(is('team:new', moved)).toBe(true);
    // Back in the first one as anybody is: it is no more theirs than any space they are in.
    expect(is(made, [...moved, { id: 'my_user_a' }])).toBe(false);
    for (const other of ['team:t1', 'team:my_user_b', 'user_b', 'guest:abc', ''])
      expect(is(other, [...moved, { id: 'my_user_b' }]), other).toBe(false);
    expect(isOwnPicture('', '', null)).toBe(false);
    // The same asked of a reader, which is asked only when a space is in question.
    const read = vi.fn(async () => moved);
    expect(await ownsPicture('user_a', 'user_a', read)).toBe(true);
    expect(read).not.toHaveBeenCalled();
    expect(await ownsPicture(made, 'user_a', read)).toBe(false);
    expect(await ownsPicture('team:new', 'user_a', read)).toBe(true);
  });
});
