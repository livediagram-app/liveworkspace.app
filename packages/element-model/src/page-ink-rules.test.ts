import { describe, expect, it } from 'vitest';
import { inkKindOf, keptCover } from './page-ink-rules';
import { createShape } from './testing/elements';

// livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape": on a dark page a glyph acting as a
// shape is a box, as a square is, and an icon its ink.
describe('a glyph acting as a shape on a page', () => {
  const glyph = { ...createShape('icon', 0, 0), iconId: 'folder' };

  it('is a box where an icon is ink and a Technology mark keeps its colours', () => {
    expect(inkKindOf(glyph)).toBe('ink');
    expect(inkKindOf({ ...glyph, iconMode: 'shape' })).toBe('box');
    expect(inkKindOf({ ...glyph, iconId: 'aws-s3' })).toBe('keep');
  });

  it('covers what is under it as a shape does, where an icon covers nothing', () => {
    expect(keptCover(glyph, 'light')).toBeUndefined();
    expect(keptCover({ ...glyph, iconMode: 'shape' }, 'light')).toBeNull();
    expect(keptCover(createShape('square', 0, 0), 'light')).toBeNull();
  });
});
