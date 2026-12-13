import { describe, expect, it } from 'vitest';
import { createShape, createSticky, createText } from './factories';
import { describeBoxedExport } from './svg-render-describe';
import { renderElementsToSvg } from './svg-render';

// docs/specs/020-import-export/export-fidelity.md "A label is set at the canvas's weight" (Work Tracker 1769).
const text = (o: object = {}) => ({
  ...createText(0, 0),
  width: 300,
  height: 60,
  label: 'Hello',
  ...o,
});

describe('an export sets a label at the canvas weight', () => {
  it('describes a one-line label at the medium weight, a bold one at 700 and a sticky at the regular one', () => {
    expect(describeBoxedExport(text()).label!.weight).toBe(500);
    expect(describeBoxedExport(text({ textBold: true })).label!.weight).toBe(700);
    expect(
      describeBoxedExport({ ...createShape('square', 0, 0), label: 'Box' }).label!.weight,
    ).toBe(500);
    expect(describeBoxedExport({ ...createSticky(0, 0), label: 'Note' }).label!.weight).toBe(400);
  });

  it('writes that weight into the SVG', () => {
    const plain = renderElementsToSvg({ elements: [text()] } as never, {});
    expect(plain).toContain('font-weight="500"');
    const bold = renderElementsToSvg({ elements: [text({ textBold: true })] } as never, {});
    expect(bold).toContain('font-weight="700"');
  });
});
