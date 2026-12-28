import { describe, expect, it } from 'vitest';
import { unsentFields } from './unsent-fields';

describe('unsentFields', () => {
  it('names what a new tab holds beyond its name and elements', () => {
    const tab = { id: 'a', name: 'A', elements: [], theme: 'forest', font: undefined, form: {} };
    expect(unsentFields(tab)).toEqual(['theme', 'form']);
    expect(unsentFields(tab, ['form'])).toEqual(['theme']);
    expect(unsentFields({ id: 'a', name: 'A', elements: [], folder: null })).toEqual([]);
  });
});
