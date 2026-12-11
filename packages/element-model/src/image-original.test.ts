import { describe, expect, it } from 'vitest';
import { originalImageIdOf, originalImageIds, withMappedOriginalImageId } from './image-original';

// liveworkspace/docs/specs/011-workbench/remove-background.md "The field": a cut-out remembers its original.
describe('image originals', () => {
  const cut = { type: 'image', imageId: 'cut', originalImageId: 'orig' };

  it('reads an image’s original, never another kind’s or an empty one', () => {
    expect(originalImageIdOf(cut)).toBe('orig');
    expect(originalImageIdOf({ type: 'shape', originalImageId: 'orig' })).toBeNull();
    expect(originalImageIdOf({ type: 'image', originalImageId: '' })).toBeNull();
    expect(originalImageIdOf({ type: 'image', originalImageId: 3 })).toBeNull();
    expect(originalImageIdOf({ type: 'image' })).toBeNull();
  });

  it('lists each original once', () => {
    expect(originalImageIds([cut, { ...cut, imageId: 'cut2' }, { type: 'image' }])).toEqual([
      'orig',
    ]);
  });

  it('maps an original through a mapping, keeping the element when nothing changes', () => {
    const mapping = new Map([['orig', 'data:image/png;base64,AA']]);
    expect(withMappedOriginalImageId(cut, mapping)).toEqual({
      ...cut,
      originalImageId: 'data:image/png;base64,AA',
    });
    const plain = { type: 'image', imageId: 'x' };
    expect(withMappedOriginalImageId(plain, mapping)).toBe(plain);
    expect(withMappedOriginalImageId(cut, new Map([['orig', 'orig']]))).toBe(cut);
  });
});
