import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import type { Box } from './boxes';
import { mergeFragments } from './merge';
import { estimateNoteSizes } from './note-size';

// Merging fragments asks only about the ones within reach (docs/specs/021-event-storming/event-storming.md Phase 8):
// a grainy photograph breaks into tens of thousands of them, and the page waits while they are merged.

const box = (x: number, y: number, w = 2, h = 2, classId = 1): Box => ({
  classId,
  x,
  y,
  w,
  h,
  pixels: w * h,
});

describe('mergeFragments', () => {
  it('joins a note cut into strips, across the squares it is looked up by', () => {
    const strips = [0, 1, 2, 3, 4].map((i) => box(95, 90 + i * 11, 50, 9));
    expect(mergeFragments(strips, 50)).toMatchObject([{ x: 95, y: 90, w: 50, h: 53 }]);
  });

  it('keeps two colours, and two fragments out of reach, apart', () => {
    const apart = [box(0, 0, 10, 10), box(11, 0, 10, 10, 2), box(40, 0, 10, 10)];
    expect(mergeFragments(apart, 50)).toHaveLength(3);
  });

  it('answers a photograph of specks quickly', () => {
    const specks = Array.from({ length: 40_000 }, (_, i) =>
      box((i % 250) * 9, Math.floor(i / 250) * 9),
    );
    const start = cpuNowMs();
    expect(mergeFragments(specks, 40)).toHaveLength(specks.length);
    estimateNoteSizes(specks, 8);
    expect(cpuNowMs() - start).toBeLessThan(cpuBudgetMs(2500));
  });
});
