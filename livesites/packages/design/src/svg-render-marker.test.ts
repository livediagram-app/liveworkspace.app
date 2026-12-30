import { describe, expect, it } from 'vitest';
import { createShape } from './factories';
import { boxedNeedsSvgRaster } from './svg-render';
import { svgBoxed } from './svg-render-boxed';

// docs/specs/009-elements/shape-markers.md: a status marker on the canvas is on every export and preview.
const box = { ...createShape('square', 0, 0), label: 'Pay' };

describe('a shape’s status marker in the export', () => {
  it('draws the dot beside the label', () => {
    const svg = svgBoxed({ ...box, marker: 'green-circle' });
    expect(svg).toContain('<circle cx="12" cy="12" r="8" fill="#22c55e"/>');
    expect(svg).toContain('>Pay<');
    expect(svgBoxed(box)).not.toContain('#22c55e');
  });

  it('draws a PNG or PDF of it from the SVG', () => {
    expect(boxedNeedsSvgRaster({ ...box, marker: 'checkbox-checked' })).toBe(true);
    expect(boxedNeedsSvgRaster(box)).toBe(false);
  });
});
