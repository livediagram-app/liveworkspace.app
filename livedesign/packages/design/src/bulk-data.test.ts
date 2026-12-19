// Bulk Create's data (docs/specs/007-editor/bulk-create.md "1. Data").
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  BULK_COLUMNS_MAX,
  BULK_ROWS_MAX,
  BULK_VALUE_MAX,
  bulkColumns,
  bulkDataFromCsv,
  bulkDataFromTable,
  bulkDataRefusal,
  bulkRefusalMessage,
  columnLetter,
  extentRows,
} from './bulk-data';

describe('bulkColumns', () => {
  it('trims, names a blank column by its letter and numbers a repeat', () => {
    expect(bulkColumns([' Name ', '', 'name', 'Photo', 'Name'])).toEqual([
      'Name',
      'Column B',
      'name 2',
      'Photo',
      'Name 3',
    ]);
  });

  it('reads at most BULK_COLUMNS_MAX columns', () => {
    expect(bulkColumns(Array.from({ length: 40 }, (_, i) => `c${i}`))).toHaveLength(
      BULK_COLUMNS_MAX,
    );
  });

  it('letters columns as a spreadsheet does', () => {
    expect([0, 1, 25, 26, 27].map(columnLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AB']);
  });
});

describe('bulkDataFromCsv', () => {
  it('takes the first record as the columns and the rest as rows, padded and cut to them', () => {
    const data = bulkDataFromCsv('Pasted CSV', 'Name,Role\n"Doe, Jane",Lead,extra\nSam\n\n,\n');
    expect(data).toEqual({
      name: 'Pasted CSV',
      source: 'csv',
      columns: ['Name', 'Role'],
      rows: [
        ['Doe, Jane', 'Lead'],
        ['Sam', ''],
      ],
    });
  });

  it('cuts a long value', () => {
    const data = bulkDataFromCsv('x', `A\n${'y'.repeat(BULK_VALUE_MAX + 50)}`);
    expect(data.rows[0]![0]).toHaveLength(BULK_VALUE_MAX);
  });

  it('reads 500 rows of 26 columns in linear time', () => {
    const header = Array.from({ length: 26 }, (_, i) => `c${i}`).join(',');
    const row = Array.from({ length: 26 }, () => '"a, ""b"""').join(',');
    const text = `${header}\n${`${row}\n`.repeat(BULK_ROWS_MAX)}`;
    let rows = 0;
    const ms = cpuMsOf(() => {
      rows = bulkDataFromCsv('x', text).rows.length;
    });
    expect(rows).toBe(BULK_ROWS_MAX);
    expect(ms).toBeLessThan(cpuBudgetMs(150));
  });
});

describe('bulkDataFromTable', () => {
  it('reads a Sheet record values as text, leaving out a row with nothing in it', () => {
    const data = bulkDataFromTable(
      'Badges · Sheet 1',
      'sheet',
      ['Name', 'Count'],
      [
        ['Ana', 3],
        [null, ''],
        ['Bo', true],
      ],
    );
    expect(data.rows).toEqual([
      ['Ana', '3'],
      ['Bo', 'true'],
    ]);
    expect(data.source).toBe('sheet');
  });
});

describe('bulkDataRefusal', () => {
  const of = (rows: number) =>
    bulkDataFromTable(
      'x',
      'csv',
      ['A'],
      Array.from({ length: rows }, (_, i) => [`r${i}`]),
    );

  it('refuses nothing, no rows and more than 500 rows; takes 500', () => {
    expect(bulkDataRefusal(bulkDataFromCsv('x', ''))).toBe('empty');
    expect(bulkDataRefusal(of(0))).toBe('no_rows');
    expect(bulkDataRefusal(of(BULK_ROWS_MAX))).toBeNull();
    expect(bulkDataRefusal(of(BULK_ROWS_MAX + 1))).toBe('too_many');
  });

  it('says why in plain words', () => {
    expect(bulkRefusalMessage('too_many', 620)).toBe(
      'This list has 620 rows. Bulk Create makes at most 500 pages at a time: use 500 rows or fewer.',
    );
    expect(bulkRefusalMessage('no_rows')).toBe('There are no rows under the column names.');
    expect(bulkRefusalMessage('empty')).toBe(
      'Paste or upload a CSV with a row of column names first.',
    );
  });
});

describe('extentRows', () => {
  it('reads the rows under the header from a filled extent', () => {
    expect(extentRows('A1:D61')).toBe(60);
    expect(extentRows('$A$1:$AB$1001')).toBe(1000);
    expect(extentRows('A1')).toBe(0);
    expect(extentRows('nonsense')).toBeNull();
    expect(extentRows(null)).toBeNull();
  });
});
