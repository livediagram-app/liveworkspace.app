import { describe, expect, it } from 'vitest';
import { PHONE_CLUSTER_BUTTON_WIDTH } from './phone-toolbar-items';

// The bottom-right cluster on a phone is one row (docs/specs/012-collaboration/session-tools.md "The Session strip"),
// with the badge of a diagram kept in GitHub too (docs/specs/027-repositories/github-diagrams.md "In the editor").

const widthAt = (rule: string, screen: number): number => {
  const [, min, taken, share, max] = /clamp\((\d+)px,calc\(\(100vw_-_(\d+)px\)\/(\d+)\),(\d+)px\)/
    .exec(rule)!
    .map(Number) as [number, number, number, number, number];
  return Math.min(max, Math.max(min, (screen - taken) / share));
};
const [plain, badged] = PHONE_CLUSTER_BUTTON_WIDTH.split(' ') as [string, string];
// The page gutters, Fit and the strips' borders.
const ROUND = 32 + 45 + 8;

describe('the cluster’s buttons on a phone', () => {
  it.each([360, 375, 390, 430])('fit one row at %i px, with the badge and without', (screen) => {
    expect(7 * widthAt(plain, screen) + ROUND + 3 * 6).toBeLessThanOrEqual(screen);
    expect(badged).toContain('has-[[data-github-badge]]');
    expect(8 * widthAt(badged, screen) + ROUND + 4 * 6).toBeLessThanOrEqual(screen);
  });
});
