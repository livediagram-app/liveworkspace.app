import { describe, expect, it } from 'vitest';
import { newPageBackgroundOf } from './tab-new-page-background';

// docs/specs/007-editor/pages-mode.md "A new page's background" and docs/specs/011-theme/canvas-and-theme-dialog.md
// "New Page Background": a tab's own background for the pages made on it.

const mint = { kind: 'solid' as const, color: '#ccfbf1' };
const picture = { kind: 'image' as const, imageId: 'img-1' };

describe('newPageBackgroundOf', () => {
  it('reads none, the chosen paper, and a fill with its pattern, dropping a picture and junk', () => {
    expect(newPageBackgroundOf({})).toBeUndefined();
    expect(newPageBackgroundOf({ newPageBackground: 3 })).toBeUndefined();
    expect(newPageBackgroundOf({ newPageBackground: [] })).toBeUndefined();
    expect(newPageBackgroundOf({ newPageBackground: {} })).toEqual({});
    expect(newPageBackgroundOf({ newPageBackground: { fill: mint, pattern: 'dots' } })).toEqual({
      fill: mint,
      pattern: 'dots',
    });
    expect(newPageBackgroundOf({ newPageBackground: { fill: picture } })).toEqual({});
  });
});
