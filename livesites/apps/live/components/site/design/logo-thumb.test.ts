// A logo's thumbnail in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel", Logo): the
// whole name shows, drawn smaller for a longer one, never under 7 px.
import { describe, expect, it } from 'vitest';
import { thumbMarkPx } from './ImageField';

describe('thumbMarkPx', () => {
  it('keeps a short name at 11 px', () => {
    expect(thumbMarkPx('Acme')).toBe(11);
  });

  it('shrinks a longer name so it fits the thumbnail', () => {
    const px = thumbMarkPx('Northfold');
    expect(px).toBeLessThan(11);
    // The mark, its gap and every letter within the 72 px inside the padding.
    expect(px * (2.25 + 0.62 * 'Northfold'.length)).toBeLessThanOrEqual(72);
  });

  it('never draws under 7 px', () => {
    expect(thumbMarkPx('A very long company name indeed')).toBe(7);
  });
});
