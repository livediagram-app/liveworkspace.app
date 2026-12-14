import { describe, expect, it } from 'vitest';
import {
  arrowLabelFontStack,
  boxedNeedsSvgRaster,
  exportFontIds,
  svgBoxed,
  type ArrowElement,
  type ImageElement,
} from './index';

// Export fidelity (docs/specs/020-import-export/export-fidelity.md): what the SVG draws, the PNG and the PDF raster
// draw too, in the same faces.
describe('export parity', () => {
  it('rasterises an image with a hero caption through its SVG, which draws the caption card', () => {
    const hero = {
      id: 'h',
      type: 'image',
      x: 0,
      y: 0,
      width: 600,
      height: 340,
      imageId: 'img-1',
      objectFit: 'cover',
      heroCaption: { title: 'Welcome', subtitle: 'Build something' },
    } as ImageElement;
    expect(svgBoxed(hero, { resolveImageHref: () => 'data:image/png;base64,AAAA' })).toContain(
      'Welcome',
    );
    expect(boxedNeedsSvgRaster(hero)).toBe(true);
  });

  it('embeds the face an arrow caption letters in', () => {
    const arrow = {
      id: 'ar',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 200, y: 0 },
      label: 'Next',
      font: 'poppins',
    } as ArrowElement;
    expect(arrowLabelFontStack(arrow)).toMatch(/Poppins/);
    expect(exportFontIds([arrow])).toContain('poppins');
  });
});
