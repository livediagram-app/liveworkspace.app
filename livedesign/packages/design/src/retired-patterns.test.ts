import { describe, expect, it } from 'vitest';
import { RETIRED_PATTERNS, isBackgroundPattern } from './retired-patterns';

// The Isometric background pattern left this product on 2026-10-25 (docs/specs/008-canvas/canvas-and-palette.md
// "Retired features"); livediagram keeps it. A stored tab on it is migrated by @liveworkspace/design-model.
describe('the retired Isometric pattern', () => {
  it('is no pattern this product offers', () => {
    expect(isBackgroundPattern('isometric')).toBe(false);
    expect(isBackgroundPattern('crosshatch')).toBe(true);
    expect(RETIRED_PATTERNS.isometric).toBe('crosshatch');
  });
});
