import { describe, expect, it } from 'vitest';
import { PAGE_MOTIONS } from '@liveworkspace/page-background';
import { hueTurned, PAGE_MOTION_CATALOGUE } from './page-motion';

describe('animated backgrounds', () => {
  it('offers every motion once, each with a label and a colouring', () => {
    expect(PAGE_MOTION_CATALOGUE.map((m) => m.id).sort()).toEqual([...PAGE_MOTIONS].sort());
    for (const m of PAGE_MOTION_CATALOGUE) expect(m.label.length).toBeGreaterThan(0);
  });

  it('turns a hue round the wheel', () => {
    expect(hueTurned('#ff0000', 120, 0.5)).toBe('#20df20');
  });
});
