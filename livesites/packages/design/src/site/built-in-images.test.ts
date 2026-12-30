import { describe, expect, it } from 'vitest';
import { BUILT_IN_IMAGES, DEFAULT_BUILT_IN_IMAGE, builtInImage } from './built-in-images';
import { ART_KINDS } from './types';
import { artSvg } from './render-art';
import { parseProps } from './parse';

describe('built-in pictures', () => {
  it('names every art kind once, each with a name', () => {
    expect(BUILT_IN_IMAGES.map((b) => b.id)).toEqual([...ART_KINDS]);
    for (const b of BUILT_IN_IMAGES) expect(b.label).toMatch(/^[A-Z][a-z]+$/);
    expect(new Set(BUILT_IN_IMAGES.map((b) => b.label)).size).toBe(BUILT_IN_IMAGES.length);
  });

  it('falls back to the default for an id it does not know, never nothing', () => {
    expect(builtInImage('peaks').id).toBe('peaks');
    expect(builtInImage('retired-art').id).toBe(DEFAULT_BUILT_IN_IMAGE);
    expect(builtInImage(undefined).id).toBe(DEFAULT_BUILT_IN_IMAGE);
    expect(artSvg('retired-art' as never, 'n1')).toContain('<svg');
    // A stored id that left the registry is dropped on read, so the image draws the default.
    expect(parseProps({ art: 'retired-art' }).art).toBeUndefined();
  });
});
