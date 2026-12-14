import { describe, expect, it } from 'vitest';
import { axisTriggersCrowded, plusDodgeTrack } from './TableAxisControls';

// docs/specs/008-canvas/canvas-and-palette.md Table: a row or column trigger whose centre would land under the
// edge-midpoint quick-connect plus steps aside. Only that one does.

describe('plusDodgeTrack', () => {
  it('picks only the track under the plus when the tracks are short', () => {
    // Three 30px rows on a phone, a 40px clearance: every centre is within reach of the midpoint (45), but only
    // the middle row is under the plus.
    expect(plusDodgeTrack([30, 30, 30], 90, 40)).toBe(1);
  });

  it('picks the nearer of two tracks straddling the midpoint', () => {
    expect(plusDodgeTrack([30, 30], 60, 40)).toBe(0);
    expect(plusDodgeTrack([20, 40], 60, 40)).toBe(1);
  });

  it('picks none when no centre is near the plus', () => {
    expect(plusDodgeTrack([100, 100], 200, 40)).toBe(-1);
  });

  it('follows pinned sizes', () => {
    // Centres at 10, 60, 160: the midpoint is 105, and only the middle one (45 away) is past the clearance.
    expect(plusDodgeTrack([20, 80, 110], 210, 40)).toBe(-1);
    expect(plusDodgeTrack([20, 80, 110], 210, 50)).toBe(1);
  });
});

// On touch every trigger shows; tracks shorter on screen than a trigger pile them up (a fitted table on a phone).
describe('axisTriggersCrowded', () => {
  it('is crowded when a track on screen is shorter than a trigger and its gap', () => {
    // 40 canvas px rows at zoom 0.33 stand 13 px tall: crowded.
    expect(axisTriggersCrowded([40, 40, 40], 1 / 0.33)).toBe(true);
    // At zoom 1 they stand 40 px: room for a 24 px trigger each.
    expect(axisTriggersCrowded([40, 40, 40], 1)).toBe(false);
  });

  it('counts a column trigger stepping aside for the plus into its neighbour', () => {
    expect(axisTriggersCrowded([40, 40, 40], 1, 34)).toBe(true);
    expect(axisTriggersCrowded([80, 80, 80], 1, 34)).toBe(false);
  });

  it('never crowds a single track', () => {
    expect(axisTriggersCrowded([10], 5)).toBe(false);
  });
});
