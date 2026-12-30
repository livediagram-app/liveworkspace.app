import { describe, expect, it } from 'vitest';
import { createPath } from '@liveworkspace/element-model/path-element';
import { elementSupportsText, isBoxed } from './index';
import type { PathAnchor } from '@liveworkspace/element-model/path-geometry';

const corner = (x: number, y: number): PathAnchor => ({ x, y, mode: 'corner' });

describe('a path in the element vocabulary', () => {
  it('is boxed and takes no text', () => {
    const el = createPath([corner(0, 0), corner(10, 10)], false);
    expect(isBoxed(el)).toBe(true);
    expect(elementSupportsText(el)).toBe(false);
  });
});
