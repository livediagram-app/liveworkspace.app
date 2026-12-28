// A function that takes one value answers for each value of an array (docs/specs/029-sheets/formulas.md "Arrays and
// spills"), and the forms Google Sheets allows that ours refused.
import { describe, expect, it } from 'vitest';
import { FUNCTIONS } from '../registry';
import { book, calc } from '../../testing/book';

const T = {
  A1: 'Apple',
  A2: 'Banana',
  A3: 'Cherry',
  B1: '1',
  B2: '2',
  B3: '3',
  C1: 'red',
  C2: 'yellow',
  C3: 'red',
  D1: '10',
  D2: '20',
  D3: '30',
  G1: '2026-01-31',
  G2: '2026-03-15',
};

// Every value a formula at F6 fills, as rows.
function filled(formula: string, cells: Record<string, string> = T): unknown {
  const b = book({ ...cells, F6: formula });
  const v = b.wb.formulaResult('sheet0xx', 5, 5);
  return typeof v === 'object' && v !== null && 'rows' in v ? v.rows : v;
}

describe('one answer for each value', () => {
  it.each<[string, unknown]>([
    ['=SUMPRODUCT(1/COUNTIF(C1:C3, C1:C3))', 2],
    ['=SUM(COUNTIF(C1:C3, {"red","yellow"}))', 3],
    ['=COUNTIFS(C1:C3, C1:C3, B1:B3, ">1")', [[1], [1], [1]]],
    ['=SUMIF(C1:C3, {"red","yellow"}, D1:D3)', [[40, 20]]],
    ['=SUMIF(C1:C3, {"red","yellow"}, D1)', [[40, 20]]],
    ['=SUMIF(C1:C3, {"red","yellow"}, D1:D2)', [[40, 20]]],
    ['=SUMIFS(D1:D3, C1:C3, {"red","yellow"})', [[40, 20]]],
    ['=AVERAGEIF(C1:C3, {"red","yellow"}, D1:D3)', [[20, 20]]],
    ['=MAXIFS(D1:D3, C1:C3, {"red","yellow"})', [[30, 20]]],
    ['=SUM(LARGE(D1:D3, {1,2}))', 50],
    ['=SUM(SMALL(D1:D3, {1,2}))', 30],
    ['=RANK(D1:D3, D1:D3)', [[3], [2], [1]]],
    ['=PERCENTILE(D1:D3, {0,1})', [[10, 30]]],
    ['=QUARTILE(D1:D3, {0,4})', [[10, 30]]],
    ['=ARRAYFORMULA(VLOOKUP(A1:A3, A1:D3, 4, FALSE))', [[10], [20], [30]]],
    ['=VLOOKUP("Apple", A1:D3, {2,4}, FALSE)', [[1, 10]]],
    [
      '=VLOOKUP(A1:A2, A1:D3, {2,4}, FALSE)',
      [
        [1, 10],
        [2, 20],
      ],
    ],
    ['=MATCH({1,3}, B1:B3, 0)', [[1, 3]]],
    ['=XMATCH({1,3}, B1:B3)', [[1, 3]]],
    ['=LOOKUP({1,3}, B1:B3, D1:D3)', [[10, 30]]],
    ['=XLOOKUP({"Apple","Cherry"}, A1:A3, D1:D3)', [[10, 30]]],
    ['=XLOOKUP("Cherry", A1:A3, B1:D3)', [[3, 'red', 30]]],
    ['=DAYS(G1:G2, G1)', [[0], [43]]],
    ['=DATEDIF(G1, G1:G2, "D")', [[0], [43]]],
    ['=IFS(B1:B3>2, "hi", B1:B3>0, "lo")', [['lo'], ['lo'], ['hi']]],
    ['=IFS(FALSE, 9, B1:B3>2, "hi", TRUE, D1:D3)', [[10], [20], ['hi']]],
    ['=IFS(B1:B2>1, "hi")', [[expect.objectContaining({ e: '#N/A' })], ['hi']]],
    ['=SWITCH(B1:B3, 1, "one", "other")', [['one'], ['other'], ['other']]],
    ['=SUM(COUNTIF(C1:C3, F1:F2/0))', expect.objectContaining({ e: '#DIV/0!' })],
  ])('%s', (formula, out) => {
    expect(filled(formula)).toEqual(out);
  });

  it('an error in an array of conditions is that answer alone', () => {
    expect(filled('=IFS({TRUE,"x"}, 1)')).toEqual([[1, expect.objectContaining({ e: '#VALUE!' })]]);
  });

  it('the cards a list of values match, one count each', () => {
    const card = (key: number, state: string) => ({ key, state }) as never;
    const list = [card(1, 'Done'), card(2, 'Done'), card(3, 'Doing')];
    const cards = {
      cards: () => list,
      knowsField: () => true,
      fieldOf: (c: { key: number; state: string }, f: string) => (f === 'State' ? c.state : c.key),
      version: 1,
    } as never;
    const b = book(
      { A1: 'Done', A2: 'Doing', B1: '=CARDCOUNT("State", A1:A2)', C1: '=CARD({1,3}, "State")' },
      { cards },
    );
    expect(['B1', 'B2', 'C1', 'D1'].map((a) => b.v(a))).toEqual([2, 1, 'Done', 'Doing']);
  });

  it('its spill is seen from a cell it fills, read first', () => {
    const b = book({ ...T, F1: '=COUNTIF(C1:C3, C1:C3)' });
    expect([b.v('F3'), b.v('F2'), b.v('F1')]).toEqual([2, 1, 2]);
  });

  it('a count over criteria as long as a big range stops at the read budget', () => {
    const cells = { A1: '=SEQUENCE(3000)', C1: '=SUM(COUNTIF(A1:A3000, A1:A3000))' };
    const b = book(cells, { rows: 3000 });
    expect(b.v('C1')).toMatchObject({ e: '#NUM!' });
  });

  it('too long a range of keys says so rather than answering for the first', () => {
    const sheets = { 'Sheet 1': { C1: '=COUNTIF(A1:A2, Big!A1:ALL1100)' }, Big: { A1: '1' } };
    expect(book(sheets, { rows: 1100, cols: 1000 }).v('C1')).toMatchObject({ e: '#NUM!' });
  });

  it('names no argument past what a function takes', () => {
    for (const [name, def] of Object.entries(FUNCTIONS)) {
      if (def.lazy || !def.each || !Number.isFinite(def.max)) continue;
      const named = Array.from({ length: 9 }, (_, i) => i).filter(def.each);
      expect(named.length, name).toBeGreaterThan(0);
      expect(Math.max(...named), name).toBeLessThan(def.max);
    }
  });
});

describe('forms Google Sheets takes', () => {
  it('IFERROR without a second argument is a blank for an error', () => {
    expect(calc('=IFERROR(1/0)')).toBeNull();
    expect(calc('=IFERROR(4)')).toBe(4);
    expect(filled('=IFERROR({4,2}/{0,1})')).toEqual([[null, 2]]);
    expect(calc('=IFNA(NA())')).toMatchObject({ e: '#N/A' });
  });

  it('REGEXEXTRACT gives each of several groups a cell', () => {
    expect(filled('=REGEXEXTRACT("12:30", "(\\d+):(\\d+)(s)?")')).toEqual([['12', '30', '']]);
    expect(filled('=REGEXEXTRACT("12:30", "(\\d+):")')).toBe('12');
    expect(filled('=REGEXEXTRACT("12:30", ":")')).toBe(':');
    expect(filled('=REGEXEXTRACT(A1:A2, "(.)(.)")')).toEqual([
      ['A', 'p'],
      ['B', 'a'],
    ]);
    expect(filled('=REGEXEXTRACT("ab", {"a","b"})')).toEqual([['a', 'b']]);
    expect(filled('=REGEXEXTRACT(1/0, "a")')).toMatchObject({ e: '#DIV/0!' });
    const b = book({ A1: '=REGEXEXTRACT("12:30", "(\\d+):(\\d+)")' });
    expect(b.v('B1')).toBe('30');
  });

  it('SPLIT of a column is a row for each text', () => {
    const cells = { A1: 'a b c', A2: 'd', A3: '=1/0', A4: '3 4' };
    expect(filled('=SPLIT(A1:A4, " ")', cells)).toEqual([
      ['a', 'b', 'c'],
      ['d', null, null],
      [expect.objectContaining({ e: '#DIV/0!' }), null, null],
      [3, 4, null],
    ]);
    expect(filled('=SPLIT(A1:A2, "")', cells)).toEqual([['a b c'], ['d']]);
  });

  it('SORT takes the cells to sort by, beside the range', () => {
    const rows = [
      ['Cherry', 3],
      ['Banana', 2],
      ['Apple', 1],
    ];
    expect(filled('=SORT(A1:B3, D1:D3, FALSE)')).toEqual(rows);
    // A column of whole numbers is values to sort by, never the column its first cell counts to.
    expect(filled('=SORT(A1:B3, B1:B3, FALSE)')).toEqual(rows);
    expect(filled('=SORT(A1:B3, C1:C3, TRUE, 2, FALSE)')).toEqual([rows[0], rows[2], rows[1]]);
    expect(filled('=SORT(A1:B3, D1:D2)')).toMatchObject({ e: '#VALUE!' });
    expect(filled('=SORT(A1:B3, A1:B3)')).toMatchObject({ e: '#VALUE!' });
  });

  it('RATE of a loan with no interest is 0', () => {
    expect(calc('=RATE(10, -100, 1000)')).toBe(0);
    expect(calc('=RATE(12, -100, 1200)')).toBe(0);
    expect(calc('=IRR({-1000, 1000})')).toBe(0);
    expect(calc('=PV(0.000001, 12, -100)')).toBeCloseTo(1199.9922, 4);
  });
});
