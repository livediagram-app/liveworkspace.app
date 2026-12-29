import { describe, expect, it } from 'vitest';
import {
  QUICK_STYLE_SIDEBAR_MIN_WIDTH,
  quickStyleInAppearanceQuery,
} from './quick-style-in-appearance';

// docs/specs/008-canvas/quick-style-panel.md "On a tablet, in Appearance too".
describe('where Quick Style lives', () => {
  it('is in Appearance below the sidebar width, a 1024 px tablet on its side keeping the sidebar', () => {
    expect(QUICK_STYLE_SIDEBAR_MIN_WIDTH).toBe(1024);
    const max = Number(/max-width: ([\d.]+)px/.exec(quickStyleInAppearanceQuery())![1]);
    expect(768).toBeLessThanOrEqual(max);
    expect(1024).toBeGreaterThan(max);
  });
});
