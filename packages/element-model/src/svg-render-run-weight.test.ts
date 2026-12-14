import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetLabelMeasureContext } from './svg-render-primitives';
import {
  exportRunMeasure,
  svgRichWrappedLabel,
  wrapExportRuns,
  type ExportRun,
} from './svg-render-labels';
import { standInBrowser, standInWidth } from './testing/font-stand-in';

// livedocuments export-fidelity.md "A label is set at the canvas's weight" (Work Tracker 1769): a rich run carries
// the weight it is set at; a run without one measures and paints as before (600 bold, 400 else).
const run = (text: string, o: Partial<ExportRun> = {}): ExportRun => ({
  text,
  color: '#000',
  size: 20,
  bold: false,
  italic: false,
  ...o,
});

describe('a rich run at its own weight', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetLabelMeasureContext();
  });
  const withCanvas = () => {
    vi.stubGlobal('document', standInBrowser().document);
    resetLabelMeasureContext();
  };

  it('measures at its weight, else 600 bold or 400', () => {
    withCanvas();
    expect(exportRunMeasure(run('Hello', { weight: 500 }))('Hello')).toBe(
      standInWidth('500 20px x', 'Hello'),
    );
    expect(exportRunMeasure(run('Hello', { bold: true, weight: 700 }))('Hello')).toBe(
      standInWidth('700 20px x', 'Hello'),
    );
    expect(exportRunMeasure(run('Hello', { bold: true }))('Hello')).toBe(
      standInWidth('600 20px x', 'Hello'),
    );
    expect(exportRunMeasure(run('Hello'))('Hello')).toBe(standInWidth('400 20px x', 'Hello'));
  });

  it('wraps at its weight and keeps runs of two weights apart', () => {
    withCanvas();
    const words = 'aaaa bbbb cccc dddd eeee';
    // Five four-letter words: 400 fits them in 260 px, 500 does not.
    const width = standInWidth('400 20px x', words) + 1;
    expect(wrapExportRuns([run(words)], width)).toHaveLength(1);
    expect(wrapExportRuns([run(words, { weight: 500 })], width)).toHaveLength(2);
    const line = wrapExportRuns([run('one ', { weight: 500 }), run('two', { weight: 700 })], 999);
    expect(line[0]!.map((r) => r.weight)).toEqual([500, 700]);
  });

  it('writes its weight into the SVG, and 600 or the label weight without one', () => {
    const svg = svgRichWrappedLabel(
      [run('Plain ', { weight: 500 }), run('bold', { bold: true, weight: 700 })],
      0,
      0,
      'start',
      999,
    );
    expect(svg).toContain('font-weight="500">Plain</tspan>');
    expect(svg).toContain('font-weight="700"> bold</tspan>');
    const before = svgRichWrappedLabel(
      [run('Plain '), run('bold', { bold: true })],
      0,
      0,
      'start',
      999,
    );
    expect(before).toContain('font-weight="400">Plain</tspan>');
    expect(before).toContain('font-weight="600"> bold</tspan>');
  });
});
