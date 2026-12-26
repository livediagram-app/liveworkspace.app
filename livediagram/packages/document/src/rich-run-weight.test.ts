import { describe, expect, it } from 'vitest';
import { createText } from './factories';
import { describeBoxedExport } from './svg-render-describe';
import { renderElementsToSvg } from './svg-render';

// A rich label's runs (export-fidelity.md "The label is also set at the canvas's weight"): one that is not bold carries
// the label's 500, as the canvas draws it; a bold one carries none, so livediagram's bold stays 600 where livedocuments'
// is 700.
describe("livediagram's rich label export", () => {
  const el = {
    ...createText(0, 0),
    width: 300,
    height: 80,
    label: 'Plain bold',
    richText: [{ text: 'Plain ' }, { text: 'bold', bold: true }],
  };

  it('paints a plain run at 500, as the label is, and keeps bold at 600', () => {
    const runs = describeBoxedExport(el).label!.runs!;
    expect(runs.map((r) => r.weight)).toEqual([500, undefined]);
    const svg = renderElementsToSvg({ elements: [el] } as never, {});
    expect(svg).toContain('font-weight="500">Plain</tspan>');
    expect(svg).toContain('font-weight="600"> bold</tspan>');
  });
});
