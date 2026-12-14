import { describe, expect, it } from 'vitest';
import { presentedImageContext } from './presented-image-context';

const context = {
  ownerId: 'o',
  documentId: 'd',
  onOpenPicker: (_id: string) => {},
  onCommitImageCrop: () => {},
};

describe('presentedImageContext (images.md "Presenting")', () => {
  it('keeps the very same context while nothing is presented', () => {
    expect(presentedImageContext(context, false)).toBe(context);
  });

  it('takes the picker and the crop away on a presented slide, keeping the rest', () => {
    const shown = presentedImageContext(context, true);
    expect(shown?.onOpenPicker).toBeUndefined();
    expect(shown?.onCommitImageCrop).toBeUndefined();
    expect(shown?.documentId).toBe('d');
    expect(context.onOpenPicker).toBeTypeOf('function');
  });

  it('passes an absent context through', () => {
    expect(presentedImageContext(undefined, true)).toBeUndefined();
  });
});
