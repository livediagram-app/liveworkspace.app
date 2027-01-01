import { describe, expect, it } from 'vitest';
import { DEFAULT_STYLE, readStyle, STYLE_BACKDROPS, STYLE_COLOURS } from './style';

describe('a person’s style', () => {
  it('starts gold on dots', () =>
    expect(DEFAULT_STYLE).toEqual({ colour: 'gold', backdrop: 'dots' }));
  it('offers eight colours and four backdrops', () => {
    expect(STYLE_COLOURS).toHaveLength(8);
    expect(STYLE_COLOURS).toContain('navy');
    expect(STYLE_BACKDROPS).toEqual(['dots', 'grid', 'lines', 'plain']);
  });
  it('takes only those two, and only from the lists', () => {
    expect(readStyle({ colour: 'navy', backdrop: 'grid', font: 'x' })).toEqual({
      colour: 'navy',
      backdrop: 'grid',
    });
    for (const bad of [
      null,
      'navy',
      { colour: 'pink', backdrop: 'grid' },
      { colour: 'navy', backdrop: 'x' },
    ])
      expect(readStyle(bad)).toBeNull();
  });
});
