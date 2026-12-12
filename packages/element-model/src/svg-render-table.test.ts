import { describe, expect, it } from 'vitest';
import { svgTableShape, tableTrackSizes } from './svg-render-table';
import { createTable } from './testing/elements';

// docs/specs/020-import-export/export-fidelity.md: a table cell's text breaks a word wider than its cell, in every
// product's export.

const textRuns = (svg: string) =>
  (svg.match(/<text\b/g) ?? []).length + (svg.match(/<tspan\b/g) ?? []).length;

describe('svgTableShape', () => {
  it('breaks a word wider than its cell rather than running into the next cell', () => {
    const table = { ...createTable(0, 0, 1, 2), width: 120, height: 80 };
    const short = svgTableShape({ ...table, cells: [['Word', '']] });
    const long = svgTableShape({
      ...table,
      cells: [['Extraordinarilylongwordwithoutanyspaces', '']],
    });
    expect(textRuns(long)).toBeGreaterThan(textRuns(short));
  });

  it('draws nothing for a table with no cells', () => {
    expect(svgTableShape({ ...createTable(0, 0), cells: [] })).toBe('');
    const { cells: _cells, ...noCells } = createTable(0, 0);
    expect(svgTableShape(noCells)).toBe('');
  });

  it('shares what is left between the unpinned tracks', () => {
    expect(tableTrackSizes(300, 3, [100, null, null])).toEqual([100, 100, 100]);
  });

  // docs/specs/008-canvas/finish.md "Tables": under Marker the grid is whole rules and the cells' colours stay flat.
  it('marks its grid lines as rules and its cell colours to keep, for the finishes', () => {
    const svg = svgTableShape({
      ...createTable(0, 0, 3, 2),
      headerRow: true,
      zebra: true,
      cellStyles: [[null, { bg: '#fde68a' }]],
    });
    const lines = svg.match(/<line [^>]*>/g)!;
    expect(lines).toHaveLength(3);
    expect(lines.every((l) => l.includes('data-marker-rule=""'))).toBe(true);
    const fills = svg.match(/<rect [^>]*>/g)!.filter((r) => !r.includes('fill="none"'));
    expect(fills.length).toBeGreaterThanOrEqual(3);
    expect(fills.every((r) => r.includes('data-finish-keep=""'))).toBe(true);
  });

  // docs/specs/009-elements/comparison-tables.md: marks and the highlighted column are livedocuments' alone.
  describe('comparison tables', () => {
    const table = {
      ...createTable(0, 0, 3, 2),
      width: 200,
      height: 120,
      headerRow: true,
      zebra: true,
      cells: [
        ['Plan', 'Pro'],
        ['Sync', '✓'],
        ['Ads', '✗'],
      ],
      highlightColumn: 1,
    };

    it('draws the grid alone unless the product asks for comparison tables', () => {
      const svg = svgTableShape(table);
      expect(svg).not.toContain('<circle');
      expect(svg).toContain('>✓<');
    });

    it('draws a tick or cross cell as a mark and frames the highlighted column', () => {
      const svg = svgTableShape(table, 'light', { comparison: true });
      expect((svg.match(/<circle\b/g) ?? []).length).toBe(2);
      expect(svg).not.toContain('>✓<');
      expect(svg).toContain('stroke-width="2"/>');
    });

    it('places marks by the alignment and ignores a column past the last', () => {
      for (const [x, y] of [
        ['left', 'top'],
        ['right', 'bottom'],
      ] as const) {
        const svg = svgTableShape(
          { ...table, textAlignX: x, textAlignY: y, highlightColumn: 5 },
          'dark',
          { comparison: true },
        );
        expect((svg.match(/<circle\b/g) ?? []).length).toBe(2);
      }
    });
  });

  // livedocuments' docs/specs/008-canvas/canvas-and-palette.md "Table rules" (Work Tracker 1733): a table of figures
  // on a slide draws a hairline between rows only, its highlighted column a quiet wash with no frame.
  it('draws only the rules between rows, and no frame or accent header, when its rules are rows', () => {
    const table = {
      ...createTable(0, 0, 3, 3),
      width: 300,
      height: 120,
      headerRow: true,
      headerFill: 'transparent',
      highlightColumn: 1,
      cells: [
        ['Region', 'Q1', 'Q2'],
        ['Leeds', '1', '2'],
        ['York', '3', '4'],
      ],
    };
    const grid = svgTableShape(table, 'light', { comparison: true });
    const rows = svgTableShape({ ...table, tableRules: 'rows' as const }, 'light', {
      comparison: true,
    });
    const vertical = (svg: string) =>
      (svg.match(/<line [^>]*>/g) ?? []).filter((l) => /x1="([\d.]+)"[^>]*x2="\1"/.test(l));
    expect(vertical(grid)).toHaveLength(2);
    expect(vertical(rows)).toHaveLength(0);
    expect(rows.match(/<line [^>]*>/g)).toHaveLength(2);
    expect(rows).not.toContain('data-marker-body-frame');
    expect(rows).not.toContain('stroke-width="2"/>');
    // The wash runs down the whole column, the header cell included.
    const wash = (svg: string) => (svg.match(/<rect x="100"[^>]*>/g) ?? []).length;
    expect(wash(rows)).toBe(3);
  });
});
