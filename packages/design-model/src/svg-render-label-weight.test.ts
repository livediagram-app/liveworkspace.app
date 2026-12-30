import { describe, expect, it } from 'vitest';
import { createSticky, createText } from './factories';
import { svgBoxed } from './svg-render-boxed';

// docs/specs/020-import-export/export-fidelity.md "The rule": the canvas sets a box's one-line label in its medium weight
// (labelTypographyClass, 500) and a sticky's writing at the regular one, so the export paints it at that weight.
describe('a label’s weight in the SVG export', () => {
  const weight = (svg: string) => /<text[^>]* font-weight="(\d+)"/.exec(svg)?.[1];

  it('sets a one-line label in the medium weight, as the canvas does', () => {
    expect(weight(svgBoxed({ ...createText(0, 0), label: 'Heading' }))).toBe('500');
  });

  it('keeps a sticky’s writing regular and a bold label bold', () => {
    expect(weight(svgBoxed({ ...createSticky(0, 0), label: 'A note' }))).toBe('400');
    expect(weight(svgBoxed({ ...createText(0, 0), label: 'Loud', textBold: true }))).toBe('600');
  });

  it('keeps the label weight on a rich run that is not bold, so colouring a word never thins the rest', () => {
    const richText = [
      { text: 'Plain ' },
      { text: 'red', color: '#ff0000' },
      { text: ' loud', bold: true },
    ];
    const svg = svgBoxed({ ...createText(0, 0), width: 400, label: 'Plain red loud', richText });
    expect([...svg.matchAll(/<tspan fill[^>]* font-weight="(\d+)"/g)].map((m) => m[1])).toEqual([
      '500',
      '500',
      '600',
    ]);
  });
});
