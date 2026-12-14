import { describe, expect, it } from 'vitest';
import { createText } from './factories';
import { describeBoxedExport } from './svg-render-describe';
import { renderElementsToSvg } from './svg-render';

// A rich run's own weight (ExportRun.weight, livedocuments' canvas weights, Work Tracker 1769) is livedocuments'
// alone: livediagram sets none, so its exports are as they were, bold staying 600 (export-fidelity.md).
describe("livediagram's rich label export is unchanged", () => {
  const el = {
    ...createText(0, 0),
    width: 300,
    height: 80,
    label: 'Plain bold',
    richText: [{ text: 'Plain ' }, { text: 'bold', bold: true }],
  };

  it('carries no run weight and paints 400 and 600', () => {
    const runs = describeBoxedExport(el).label!.runs!;
    expect(runs.every((r) => !('weight' in r))).toBe(true);
    const svg = renderElementsToSvg({ elements: [el] } as never, {});
    expect(svg).toContain('font-weight="400">Plain</tspan>');
    expect(svg).toContain('font-weight="600"> bold</tspan>');
  });
});
