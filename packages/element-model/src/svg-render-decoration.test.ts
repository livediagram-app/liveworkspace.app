import { describe, expect, it } from 'vitest';
import { arrowLabelPass } from './arrow-label-layout';
import { svgArrow } from './svg-render-arrows';
import { svgRichWrappedLabel, wrapExportRuns, type ExportRun } from './svg-render-labels';
import { svgTableShape } from './svg-render-table';
import { createArrow, createTable } from './testing/elements';

// docs/specs/020-import-export/export-fidelity.md: a caption, a table cell or part of a label the canvas underlines
// or strikes through carries the same lines in every export (the PNG draws arrows and tables through this SVG).

const run = (text: string, extra: Partial<ExportRun> = {}): ExportRun => ({
  text,
  color: '#000000',
  size: 14,
  bold: false,
  italic: false,
  ...extra,
});

describe('export text decoration', () => {
  it('underlines and strikes through an arrow caption', () => {
    const arrow = { ...createArrow(0, 0, 300, 0), label: 'calls' };
    const svgOf = (a: typeof arrow) => svgArrow(a, [a], 'light', undefined, arrowLabelPass([a]));
    expect(svgOf(arrow)).not.toContain('text-decoration');
    expect(svgOf({ ...arrow, textUnderline: true, textStrikethrough: true })).toContain(
      'text-decoration="underline line-through"',
    );
    expect(svgOf({ ...arrow, textStrikethrough: true })).toContain(
      'text-decoration="line-through"',
    );
  });

  it('underlines a table cell styled so, and every cell of a struck-through table', () => {
    const table = { ...createTable(0, 0, 1, 2), width: 200, height: 40, cells: [['One', 'Two']] };
    expect(svgTableShape(table)).not.toContain('text-decoration');
    const one = svgTableShape({ ...table, cellStyles: [[{ underline: true }, null]] });
    expect(one.match(/text-decoration="underline"/g)).toHaveLength(1);
    const whole = svgTableShape({ ...table, textUnderline: true, textStrikethrough: true });
    expect(whole.match(/text-decoration="underline line-through"/g)).toHaveLength(2);
    // A cell set to not underlined stays plain under an underlined table.
    const off = svgTableShape({
      ...table,
      textUnderline: true,
      cellStyles: [[{ underline: false }, null]],
    });
    expect(off.match(/text-decoration="underline"/g)).toHaveLength(1);
  });

  it('decorates only the runs that carry it in a rich label', () => {
    const svg = svgRichWrappedLabel(
      [run('plain '), run('under', { underline: true }), run(' struck', { strikethrough: true })],
      0,
      0,
      'start',
      400,
    );
    expect(svg.match(/text-decoration="underline"/g)).toHaveLength(1);
    expect(svg.match(/text-decoration="line-through"/g)).toHaveLength(1);
    expect(svg).not.toMatch(/<text [^>]*text-decoration/);
  });

  it('keeps a decorated run apart from a plain one when wrapping', () => {
    const lines = wrapExportRuns([run('a '), run('b', { underline: true })], 400);
    expect(lines[0]).toHaveLength(2);
    expect(lines[0]![1]!.underline).toBe(true);
  });
});
