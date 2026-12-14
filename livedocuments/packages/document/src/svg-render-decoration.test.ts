import { describe, expect, it } from 'vitest';
import { createShape, createText } from './factories';
import { svgBoxed } from './svg-render-boxed';

// docs/specs/020-import-export/export-fidelity.md "The rule": a label the canvas underlines or strikes through is
// underlined or struck through in every export (Format panel's Text: italic / underline / strikethrough).
describe('a label’s underline and strikethrough in the SVG export', () => {
  const textTag = (svg: string) => /<text[^>]*>/.exec(svg)?.[0] ?? '';

  it('underlines a text element’s words', () => {
    const el = { ...createText(0, 0), label: 'Read me', textUnderline: true };
    expect(textTag(svgBoxed(el))).toContain('text-decoration="underline"');
  });

  it('strikes a shape’s label through, and draws both when both are on', () => {
    const struck = { ...createShape('square', 0, 0), label: 'Old', textStrikethrough: true };
    expect(textTag(svgBoxed(struck))).toContain('text-decoration="line-through"');
    const both = { ...struck, textUnderline: true };
    expect(textTag(svgBoxed(both))).toContain('text-decoration="underline line-through"');
  });

  it('decorates a rich label too, and nothing when neither is on', () => {
    const rich = {
      ...createText(0, 0),
      label: 'Bold and plain',
      richText: [{ text: 'Bold', bold: true }, { text: ' and plain' }],
      textUnderline: true,
    };
    // Each run carries its own lines, as the canvas sets each run (effectiveRunStyle).
    expect(svgBoxed(rich).match(/<tspan [^>]*text-decoration="underline"/g)).toHaveLength(2);
    expect(svgBoxed({ ...createText(0, 0), label: 'Plain' })).not.toContain('text-decoration');
  });

  it('leaves a run set to not underlined plain, and strikes through only the run that asks', () => {
    const rich = {
      ...createText(0, 0),
      label: 'Plain struck',
      richText: [
        { text: 'Plain', underline: false },
        { text: ' struck', strikethrough: true },
      ],
      textUnderline: true,
    };
    const svg = svgBoxed(rich);
    expect(textTag(svg)).not.toContain('text-decoration');
    expect(svg).toMatch(/<tspan [^>]*text-decoration="underline line-through"[^>]*> struck</);
    expect(svg).not.toMatch(/<tspan [^>]*text-decoration[^>]*>Plain</);
  });
});
