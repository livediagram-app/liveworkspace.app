import { describe, expect, it } from 'vitest';
import { createShape, duplicateElements, type ShapeElement } from './index';

describe('chip validation, copies and export', () => {
  it('follows a copied host, and lands detached when copied alone', () => {
    const host = { ...createShape('square', 0, 0), id: 'h' };
    const b = {
      ...createShape('badge', 0, 0),
      id: 'b',
      attachedTo: 'h',
      attachAt: 'top' as const,
    };
    const both = duplicateElements([host, b], new Set(['h', 'b']), 10, 10)
      .newElements as ShapeElement[];
    const copyHost = both.find((e) => e.shape === 'square')!;
    expect(both.find((e) => e.shape === 'badge')!.attachedTo).toBe(copyHost.id);
    const alone = duplicateElements([host, b], new Set(['b']), 10, 10)
      .newElements as ShapeElement[];
    expect(alone[0]!.attachedTo).toBeUndefined();
    expect(alone[0]!.attachAt).toBeUndefined();
  });
});
