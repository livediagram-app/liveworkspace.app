import { describe, expect, it } from 'vitest';
import { plateCap, plateFit } from './plate-cap';

describe('plateCap', () => {
  it('stands a picture up to 260 px in a tall window', () => {
    expect(plateCap(1225)).toBe(260);
    expect(plateCap(0)).toBe(260);
  });

  it('brings it down in a short window so two whole cards show', () => {
    const cap = plateCap(900);
    expect(cap).toBeLessThan(260);
    // Two cards (the picture and its words) and the gap fit the pane under its heading.
    expect(2 * (cap + 58) + 8).toBeLessThanOrEqual(900 - 416 - 40);
  });

  it('never goes under 140 px', () => {
    expect(plateCap(600)).toBe(140);
  });
});

describe('plateFit', () => {
  // A card 480 wide over a 1440 frame fills at a third.
  const fill = 480 / 1440;

  it('draws a section that fits whole, filling the card', () => {
    expect(plateFit(480, 1440, 300, 160, null)).toEqual({
      scale: fill,
      height: 100,
      left: 0,
      top: 0,
      cutTop: false,
      cutBottom: false,
    });
  });

  it('draws one a little over the cap whole and smaller, centred across the card', () => {
    const got = plateFit(480, 1440, 540, 160, null);
    expect(got.scale).toBeCloseTo(160 / 540);
    expect(got.height).toBeCloseTo(160);
    expect(got.left).toBeCloseTo((480 - 1440 * (160 / 540)) / 2);
    expect(got.cutTop || got.cutBottom).toBe(false);
  });

  it('cuts a tall hero round its words, centred on them, so its headline and buttons show', () => {
    // A 1050 tall split hero, its words from 300 to 750.
    const got = plateFit(480, 1440, 1050, 160, { top: 300, bottom: 750 });
    // As small as it takes to show the words and the room round them, never under three quarters.
    expect(got.scale).toBeCloseTo(160 / (450 + 96));
    expect(got.scale).toBeGreaterThanOrEqual(fill * 0.75);
    expect(got.height).toBe(160);
    const shown = 160 / got.scale;
    expect(got.top).toBeLessThanOrEqual(300);
    expect(got.top + shown).toBeGreaterThanOrEqual(750);
    expect(got.cutTop).toBe(true);
    expect(got.cutBottom).toBe(true);
  });

  it('shows the opening of words that run past the cap, heading first', () => {
    const got = plateFit(480, 1440, 2400, 160, { top: 120, bottom: 2280 });
    expect(got.top).toBe(120 - 48);
    expect(got.cutTop).toBe(true);
    expect(got.cutBottom).toBe(true);
  });

  it('keeps the top of a tall section with no words in view', () => {
    const got = plateFit(480, 1440, 2400, 160, null);
    expect(got).toMatchObject({ scale: fill, top: 0, cutTop: false, cutBottom: true });
  });

  it('draws nothing to scale before the card is measured', () => {
    expect(plateFit(0, 1440, 500, 160, null).scale).toBe(0);
  });
});
