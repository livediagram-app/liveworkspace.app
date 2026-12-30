import { describe, expect, it } from 'vitest';
import { pagesOf } from './page';
import { defaultPageImageOverlay } from './page-image';

// docs/specs/007-editor/pages-mode.md "Image backgrounds".
const ID = '3f2b8c1e-0d4a-4f7e-9b1c-2a6d8e0f1a2b';
const page = (fill: unknown, kind?: string) => ({
  id: 'p',
  orientation: 'portrait',
  ...(kind ? { kind } : {}),
  background: { fill },
});
const read = (fill: unknown, kind?: string) => pagesOf({ pages: [page(fill, kind)] })[0]!;

describe('image fills are read safely', () => {
  it('drops a picture from a logo page', () => {
    expect(read({ kind: 'image', imageId: ID }, 'logo').background).toBeUndefined();
  });
});

describe('a picture page reads as its tone under its overlay', () => {
  it('defaults to a readable wash for the canvas', () => {
    expect(defaultPageImageOverlay(false)).toEqual({ kind: 'light', strength: 0.6 });
    expect(defaultPageImageOverlay(true)).toEqual({ kind: 'dark', strength: 0.6 });
  });
});
