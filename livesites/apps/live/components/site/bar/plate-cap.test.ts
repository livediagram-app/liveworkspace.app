import { describe, expect, it } from 'vitest';
import { plateCap } from './plate-cap';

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
