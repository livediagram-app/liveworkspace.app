import { describe, expect, it } from 'vitest';
import { STEP_REST_LG_PX, stageScale } from './flow-chrome';

// The desktop stage's box (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Motion): one size for every
// step of a window, so a move between steps shifts nothing; larger off the steps; never below 0.72.
describe('stageScale', () => {
  it('sizes every step from the window alone, leaving room for the tallest dock', () => {
    expect(stageScale(1440, 900, true)).toBe(0.72);
    expect(stageScale(1920, 1080, true)).toBeCloseTo((1080 - 80 - STEP_REST_LG_PX) / 440);
    expect(stageScale(2560, 1600, true)).toBe(1);
  });

  it('draws the welcome and the finish larger, and never wider than the window allows', () => {
    expect(stageScale(1440, 900, false)).toBe(1);
    expect(stageScale(1024, 1400, false)).toBeCloseTo(0.96);
    expect(stageScale(1100, 600, false)).toBe(0.72);
  });
});
