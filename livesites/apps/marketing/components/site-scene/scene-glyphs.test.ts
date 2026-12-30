import { primsBounds } from '@liveworkspace/icons';
import { describe, expect, it } from 'vitest';

import { GLYPHS, inkShift, type GlyphName } from './scene-glyphs';

describe('scene glyphs centre on their ink', () => {
  it('moves each glyph so its blank margins above and below are equal', () => {
    for (const name of Object.keys(GLYPHS) as GlyphName[]) {
      const b = primsBounds(GLYPHS[name]);
      if (!b) continue;
      const shift = inkShift(name);
      expect(b.minY + shift).toBeCloseTo(24 - (b.maxY + shift), 6);
    }
  });
});
