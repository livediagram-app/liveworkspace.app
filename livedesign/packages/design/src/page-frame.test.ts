import { describe, expect, it } from 'vitest';
import { layOutPages, newLogoPage } from './page';
import { pageExportFrame } from './page-frame';

describe('a page’s frame', () => {
  it('leaves a logo page’s plain paper see-through when asked', () => {
    const [logo] = layOutPages([newLogoPage('l')]);
    expect(pageExportFrame(logo!, { transparentPaper: true })).toMatchObject({
      transparent: true,
      backgroundSvg: '',
    });
  });
});
