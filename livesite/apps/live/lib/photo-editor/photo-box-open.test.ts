import { describe, expect, it } from 'vitest';
import { photoBoxOpen, setPhotoBoxOpen } from './photo-box-open';

describe('photo box open', () => {
  it('holds the page whose box is open, and is null once it closes', () => {
    expect(photoBoxOpen()).toBeNull();
    setPhotoBoxOpen('p1');
    expect(photoBoxOpen()).toBe('p1');
    setPhotoBoxOpen(null);
    expect(photoBoxOpen()).toBeNull();
  });
});
