import { describe, expect, it } from 'vitest';
import { changeWords } from './latest';

describe('changeWords', () => {
  it('names who changed it, else starts with the change', () => {
    expect(changeWords({ who: 'Sam', what: 'edited it' })).toBe('Sam edited it');
    expect(changeWords({ who: 'You', what: 'commented on it' })).toBe('You commented on it');
    expect(changeWords({ who: null, what: 'edited it' })).toBe('Edited it');
  });
});
