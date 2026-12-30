import { describe, expect, it } from 'vitest';
import { isValidComponentPatch } from './component-validate';
import { box } from './components.test.fixtures';

describe('isValidComponentPatch', () => {
  it('accepts known keys of the right shape only', () => {
    expect(
      isValidComponentPatch({
        name: 'A',
        archived: false,
        upsert: [box('a', 0, 0)],
        remove: ['b'],
        order: ['a'],
      }),
    ).toBe(true);
    expect(isValidComponentPatch(null)).toBe(false);
    expect(isValidComponentPatch({ extra: 1 })).toBe(false);
    expect(isValidComponentPatch({ name: '' })).toBe(false);
    expect(isValidComponentPatch({ archived: 1 })).toBe(false);
    expect(isValidComponentPatch({ upsert: [{}] })).toBe(false);
    expect(isValidComponentPatch({ remove: [1] })).toBe(false);
    expect(isValidComponentPatch({ order: 'a' })).toBe(false);
  });
});
