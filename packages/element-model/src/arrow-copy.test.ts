import { describe, expect, it } from 'vitest';
import { clearOfOriginal } from './arrow-copy';
import type { Endpoint } from './element';

// livedesign/docs/specs/008-canvas/arrow-to-arrow.md: a copy riding the same lines is not laid over the original.
const on = (arrowId: string, t: number): Endpoint => ({ kind: 'on-arrow', arrowId, t });
const pin: Endpoint = { kind: 'pinned', elementId: 'x', anchor: 'e' };

describe('clearOfOriginal', () => {
  it('slides both ends along their lines, back from the end of one', () => {
    const ends = { from: on('a', 0.25), to: on('b', 1) };
    expect(clearOfOriginal(ends, ends)).toEqual({ from: on('a', 0.35), to: on('b', 0.9) });
  });

  it('leaves a copy that already differs, and one with a pinned or free end', () => {
    const ends = { from: on('a', 0.25), to: on('b', 0.5) };
    const moved = { from: on('copy-of-a', 0.25), to: on('b', 0.5) };
    expect(clearOfOriginal(moved, ends)).toBe(moved);
    const pinned = { from: on('a', 0.25), to: pin };
    expect(clearOfOriginal(pinned, pinned)).toBe(pinned);
  });
});
