import { describe, expect, it } from 'vitest';
import {
  elementImageId,
  elementOriginalImageId,
  elementsHeldImageIds,
  elementsImageIds,
  withMappedImageId,
} from '@liveworkspace/document-model/element-images';
import { createImage } from '@liveworkspace/document-model/factories';
import { createShape } from '@liveworkspace/document-model/shape-factory';

// docs/specs/009-elements/quote.md "The slots": a quote's photo is a picture like an image's.
describe('elementImageId', () => {
  const image = { ...createImage(0, 0), imageId: 'a' };
  const quote = { ...createShape('quote', 0, 0), imageId: 'q' };

  it("reads an image's picture and a quote's photo, nothing else", () => {
    expect(elementImageId(image)).toBe('a');
    expect(elementImageId({ ...image, imageId: null })).toBeNull();
    expect(elementImageId(quote)).toBe('q');
    expect(elementImageId(createShape('quote', 0, 0))).toBeNull();
    expect(elementImageId({ ...createShape('card', 0, 0), imageId: 'x' })).toBeNull();
  });

  it('gathers each picture once, in order', () => {
    expect(elementsImageIds([quote, image, { ...image, id: 'b' }])).toEqual(['q', 'a']);
  });

  it('maps a picture through an offline copy, leaving the rest', () => {
    const map = new Map([
      ['q', 'data:image/png;base64,AA'],
      ['a', 'a'],
    ]);
    expect(withMappedImageId(quote, map).imageId).toBe('data:image/png;base64,AA');
    expect(withMappedImageId(image, map)).toBe(image);
    const card = createShape('card', 0, 0);
    expect(withMappedImageId(card, map)).toBe(card);
  });
});

// liveworkspace/docs/specs/011-workbench/remove-background.md "The field": a cut-out remembers its original.
describe('a cut-out and its original', () => {
  const cut = { ...createImage(0, 0), imageId: 'cut', originalImageId: 'orig' };

  it("reads an image's original, nothing of an empty one or another kind", () => {
    expect(elementOriginalImageId(cut)).toBe('orig');
    expect(elementOriginalImageId({ ...cut, originalImageId: '' })).toBeNull();
    expect(elementOriginalImageId(createImage(0, 0))).toBeNull();
    expect(elementOriginalImageId(createShape('card', 0, 0))).toBeNull();
  });

  it('holds the placed pictures first, then the originals, each once; drawing reads only the placed', () => {
    const plain = { ...createImage(0, 0), id: 'p', imageId: 'orig' };
    expect(elementsHeldImageIds([cut, plain])).toEqual(['cut', 'orig']);
    expect(elementsHeldImageIds([cut])).toEqual(['cut', 'orig']);
    expect(elementsImageIds([cut])).toEqual(['cut']);
  });

  it('maps the original through an offline copy with the picture, or alone', () => {
    const both = withMappedImageId(
      cut,
      new Map([
        ['cut', 'data:c'],
        ['orig', 'data:o'],
      ]),
    );
    expect(both).toMatchObject({ imageId: 'data:c', originalImageId: 'data:o' });
    const alone = withMappedImageId(cut, new Map([['orig', 'data:o']]));
    expect(alone).toMatchObject({ imageId: 'cut', originalImageId: 'data:o' });
    expect(withMappedImageId(cut, new Map([['x', 'y']]))).toBe(cut);
  });
});
