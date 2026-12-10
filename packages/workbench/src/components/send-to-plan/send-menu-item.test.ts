import { describe, expect, it } from 'vitest';
import { elementNoun } from './send-menu-item';

describe('elementNoun', () => {
  it('names a sticky, a shape and anything else as the cards will', () => {
    expect(elementNoun('sticky')).toBe('sticky');
    expect(elementNoun('shape')).toBe('shape');
    expect(elementNoun('text')).toBe('element');
  });
});
