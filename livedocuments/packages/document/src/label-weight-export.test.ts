import { afterEach, describe, expect, it, vi } from 'vitest';
import { labelCssFont, labelWeight } from '@liveworkspace/element-model/label-weight';
import { resetLabelMeasureContext } from '@liveworkspace/element-model/svg-render-primitives';
import { wrapExportRuns } from '@liveworkspace/element-model/svg-render-labels';
import { standInBrowser, standInWidth } from '@liveworkspace/element-model/testing/font-stand-in';
import { createShape, createSticky, createText } from '@liveworkspace/document-model/factories';
import { describeBoxedExport } from '@liveworkspace/document-model/svg-render-describe';
import { renderElementsToSvg } from '@liveworkspace/document-model/svg-render';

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

// A rich label: each run at the canvas's weight (a bold run 700, any other the box's medium 500), so its export
// breaks on the words the canvas does.
describe('a rich label exports at the canvas weight', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetLabelMeasureContext();
  });

  // The canvas's lines: its words, each in its run's canvas font, wrapped greedily across the box.
  function canvasLines(runs: { text: string; bold?: boolean }[], room: number): string[] {
    const words = runs.flatMap((r) =>
      r.text
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => ({
          w,
          font: labelCssFont({ weight: labelWeight({ textBold: r.bold }), px: 32 }),
        })),
    );
    const lines: string[] = [];
    let line = '';
    let used = 0;
    for (const { w, font } of words) {
      const ww = standInWidth(font, w);
      const space = line ? standInWidth(font, ' ') : 0;
      if (line && used + space + ww > room) {
        lines.push(line);
        line = w;
        used = ww;
      } else {
        line += (line ? ' ' : '') + w;
        used += space + ww;
      }
    }
    return [...lines, line];
  }

  it('breaks on the same words as its canvas measure', () => {
    vi.stubGlobal('document', standInBrowser().document);
    resetLabelMeasureContext();
    const richText = [
      { text: 'Serve every guest ', bold: true },
      { text: 'at a table, on a real plate, with time to talk' },
    ];
    const el = text({
      label: richText.map((r) => r.text).join(''),
      richText,
      width: 420,
      textSize: 'lg',
    });
    const label = describeBoxedExport(el).label!;
    expect(label.runs!.map((r) => r.weight)).toEqual([700, 500]);
    const exported = wrapExportRuns(label.runs!, label.maxWidth, label.fontFamily).map((line) =>
      line
        .map((r) => r.text)
        .join('')
        .trim(),
    );
    expect(exported).toEqual(canvasLines(richText, label.maxWidth));
    expect(exported.length).toBeGreaterThan(1);
  });
});
