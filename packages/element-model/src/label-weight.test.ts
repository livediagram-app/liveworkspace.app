import { describe, expect, it } from 'vitest';
import { labelCssFont, labelWeight } from './label-weight';

// livedocuments export-fidelity.md "A label is set at the canvas's weight" (Work Tracker 1769).
describe('labelWeight', () => {
  it('is the canvas weight: medium for a box label, regular for a sticky, 700 bold, a set weight first', () => {
    expect(labelWeight({})).toBe(500);
    expect(labelWeight({}, true)).toBe(400);
    expect(labelWeight({ textBold: true })).toBe(700);
    expect(labelWeight({ textBold: true }, true)).toBe(700);
    expect(labelWeight({ textBold: true, fontWeight: 300 })).toBe(300);
  });
});

describe('labelCssFont', () => {
  it('writes weight, style, size and face, the UI sans when unset', () => {
    expect(labelCssFont({ weight: 500, px: 22 })).toBe('500 22px system-ui, sans-serif');
    expect(labelCssFont({ weight: 700, italic: true, px: 32, family: 'Inter' })).toBe(
      '700 italic 32px Inter',
    );
  });
});
