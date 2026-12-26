import { describe, expect, it } from 'vitest';
import { isSecondFinger } from './second-finger';

describe('isSecondFinger', () => {
  it('is a touch that is not the first one down, never a mouse or a pen', () => {
    expect(isSecondFinger({ pointerType: 'touch', isPrimary: false })).toBe(true);
    expect(isSecondFinger({ pointerType: 'touch', isPrimary: true })).toBe(false);
    expect(isSecondFinger({ pointerType: 'mouse', isPrimary: false })).toBe(false);
    expect(isSecondFinger({ pointerType: 'pen', isPrimary: false })).toBe(false);
  });
});
