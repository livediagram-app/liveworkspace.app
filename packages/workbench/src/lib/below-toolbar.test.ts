import { describe, expect, it } from 'vitest';
import { belowToolbarStyle } from './below-toolbar';
import { resolveUiScales, UI_SCALE_TOOLBAR_BASE } from './ui-scale';

// Where the row of chrome across the top ends, as the strip, the Draw dock, the menu card and the top right card draw
// it: 12 px down, 46 px tall at the toolbar's drawn scale.
const rowBottom = (scale: number) => 12 + 46 * scale;
const drawn = (uiScaleToolbar: number, uiScaleCornerButtons = 1, mobile = false) =>
  resolveUiScales({ uiScaleToolbar, uiScaleCornerButtons }, { mobile }).toolbar;

describe('belowToolbarStyle', () => {
  it.each([0.8, 0.9, 1])('leaves a message where its class puts it at %f', (size) => {
    for (const rest of [12, 64, 68, 80, 116])
      expect(belowToolbarStyle(rest, drawn(size))).toBeUndefined();
  });

  it('leaves a message where its class puts it on a phone, whatever size is stored', () => {
    for (const size of [0.8, 1, 1.25, 1.4])
      expect(belowToolbarStyle(68, drawn(size, 1, true))).toBeUndefined();
  });

  it.each([1.05, 1.25, 1.4])('starts every message under the top row at %f', (size) => {
    for (const corner of [0.8, 1, 1.2]) {
      const scale = drawn(size, corner);
      for (const rest of [12, 64, 68, 80, 116])
        expect(belowToolbarStyle(rest, scale)!.top).toBeGreaterThanOrEqual(rowBottom(scale) + 3);
    }
  });

  it('moves a message down by what the toolbar grew, no more', () => {
    const grown = 46 * (drawn(1.4) - UI_SCALE_TOOLBAR_BASE);
    expect(belowToolbarStyle(68, drawn(1.4))!.top).toBeCloseTo(68 + grown, 1);
    expect(belowToolbarStyle(116, drawn(1.4))!.top).toBeCloseTo(116 + grown, 1);
  });
});
