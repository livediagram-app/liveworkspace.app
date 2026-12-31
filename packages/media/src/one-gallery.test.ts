import { describe, expect, it } from 'vitest';
import { galleryKey, isBareOwner, ownsPicture, personOfGallery, sameGallery } from './one-gallery';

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

  it('is somebody’s own only while they are in it', async () => {
    const own = async () => [{ id: 'my_user_a', own: true as const }, { id: 't1' }];
    expect(await ownsPicture('user_a', 'user_a', async () => [])).toBe(true);
    expect(await ownsPicture('team:my_user_a', 'user_a', own)).toBe(true);
    expect(await ownsPicture('team:my_user_a', 'user_a', async () => [])).toBe(false);
    expect(await ownsPicture('team:my_user_a', 'user_b', async () => [{ id: 'my_user_a' }])).toBe(
      false,
    );
    expect(await ownsPicture('team:t1', 'user_a', own)).toBe(false);
    expect(await ownsPicture('user_b', 'user_a', own)).toBe(false);
  });
});
