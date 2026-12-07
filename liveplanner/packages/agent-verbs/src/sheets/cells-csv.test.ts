import { describe, expect, it } from 'vitest';
import { cellsCsv } from './cells-csv';

describe('cellsCsv', () => {
  it('writes every row and column of the range, the shown values, empty cells empty', () => {
    const cells = [
      { at: 'A1', display: 'Item' },
      { at: 'B1', display: 'Cost' },
      { at: 'A3', display: 'Desk, oak' },
      { at: 'B3', display: '300' },
    ];
    expect(cellsCsv('A1:C3', cells)).toBe('Item,Cost,\r\n,,\r\n"Desk, oak",300,\r\n');
  });

  it('makes a value a spreadsheet would run inert, and answers nothing for no range', () => {
    expect(cellsCsv('A1', [{ at: 'A1', display: '=HYPERLINK("x")' }])).not.toMatch(/^=/);
    expect(cellsCsv('', [])).toBe('');
    // A cell outside the range, or not a cell at all, is left out.
    expect(
      cellsCsv('A1', [
        { at: 'B2', display: 'x' },
        { at: 'nope', display: 'y' },
      ]),
    ).toBe('\r\n');
  });
});
