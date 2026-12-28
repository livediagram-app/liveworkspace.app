import { describe, expect, it } from 'vitest';
import { book } from './testing/book';
import { applySheetWrite, type SheetWrite } from './store';
import { serialFromDate } from './dates';
import { findMatches, replaceAll } from './find';
import {
  columnValueCounts,
  conditionMatches,
  conditionValueOf,
  conditionValueText,
  filteredOutRows,
  isFilterCondition,
} from './filter';
import { renderWindow } from './engine/render';
import { inputAsText, readTypedInput } from './typed-input';
import { cellKey, type FilterCondition } from './sheet';
import { Workbook } from './engine/workbook';

const ctx = { now: 1, by: { id: '', name: '', color: '#000000' } };
function apply(b: ReturnType<typeof book>, sheetId: string, w: SheetWrite) {
  const i = b.sheets.findIndex((s) => s.id === sheetId);
  const r = applySheetWrite(b.sheets[i]!, w, ctx);
  b.sheets[i] = r.sheet;
  b.wb.updateSheet(r.sheet, w.kind === 'cells' ? r.touched : undefined);
}

describe('find, filter and render', () => {
  it('finds values and formulas, and replaces all', () => {
    const b = book({ A1: 'Apple pie', A2: 'apple', B1: '=CONCAT("app", "le")', B2: '42' });
    const id = b.sheets[0]!.id;
    expect(findMatches(b.wb, id, 'apple')).toEqual([
      { r: 0, c: 0 },
      { r: 0, c: 1 },
      { r: 1, c: 0 },
    ]);
    expect(findMatches(b.wb, id, 'apple', { matchCase: true })).toEqual([
      { r: 0, c: 1 },
      { r: 1, c: 0 },
    ]);
    expect(findMatches(b.wb, id, 'apple', { entireCell: true })).toEqual([
      { r: 0, c: 1 },
      { r: 1, c: 0 },
    ]);
    expect(findMatches(b.wb, id, 'CONCAT', { inFormulas: true })).toEqual([{ r: 0, c: 1 }]);
    expect(findMatches(b.wb, id, '')).toEqual([]);
    const r = replaceAll(b.wb, id, 'apple', 'pear');
    expect(r.count).toBe(2);
    apply(b, id, { kind: 'cells', cells: r.cells });
    expect([b.v('A1'), b.v('A2'), b.v('B1')]).toEqual(['pear pie', 'pear', 'apple']);
    const f = replaceAll(b.wb, id, '"app"', '"gr"', { inFormulas: true });
    apply(b, id, { kind: 'cells', cells: f.cells });
    expect(b.v('B1')).toBe('grle');
    expect(replaceAll(b.wb, id, '42', '', { entireCell: true }).cells[0]!.i).toBeNull();
    expect(replaceAll(b.wb, id, 'x', 'y').count).toBe(0);
    // Read as typed, with the format it is typed in; a cell with a format of its own keeps it.
    expect(replaceAll(b.wb, id, '42', '42%').cells).toEqual([
      expect.objectContaining({ i: { n: 0.42 }, f: { nf: 'percent' } }),
    ]);
    expect(replaceAll(b.wb, id, '', 'y').count).toBe(0);
    expect(replaceAll(b.wb, 'nope', 'x', 'y').count).toBe(0);
    expect(replaceAll(b.wb, id, 'CONCAT', 'CONCAT(', { inFormulas: true }).count).toBe(0);
  });
  // formulas.md "What a typed input becomes": separators are read in the typist's locale, so the text a number is
  // edited from (and replaced in) is written in it too; read back unchanged it is the same number.
  it('writes a number in the locale it is read back in, so an edit or a replace keeps it', () => {
    const b = book({ A1: '1.234', A2: '1.5', A3: '0.0000001', A4: '-2.5' });
    const id = b.sheets[0]!.id;
    const de = new Workbook({ sheets: b.sheets, locale: 'de-DE' });
    const ctx = de.ctxFor(id);
    const inputs = [0, 1, 2, 3].map(
      (r) =>
        b.sheets[0]!.cells.get(cellKey(b.sheets[0]!.layout.rows[r]!, b.sheets[0]!.layout.cols[0]!))!
          .input,
    );
    expect(inputs.map((i) => inputAsText(i, ctx, 'de-DE'))).toEqual([
      '1,234',
      '1,5',
      '1E-7',
      '-2,5',
    ]);
    for (const i of inputs)
      for (const locale of ['de-DE', 'fr-FR', 'en-US', 'en-GB'])
        expect(readTypedInput(inputAsText(i, ctx, locale), locale, ctx)).toEqual({
          kind: 'value',
          input: i,
        });
    // Without a locale (an agent's read, always en-GB) it stays as before.
    expect(inputAsText(inputs[1], ctx)).toBe('1.5');
    expect(replaceAll(de, id, '5', '7').cells).toEqual([
      { r: b.sheets[0]!.layout.rows[1]!, c: b.sheets[0]!.layout.cols[0]!, i: { n: 1.7 } },
      { r: b.sheets[0]!.layout.rows[3]!, c: b.sheets[0]!.layout.cols[0]!, i: { n: -2.7 } },
    ]);
  });

  it('replaces in a date as it is shown, never in its serial number', () => {
    const b = book({ A1: '8/10/2026', A2: '3/3/2026', A3: '8/10/2026 14:30', A4: '46303' });
    const id = b.sheets[0]!.id;
    const change = (query: string, by: string) => {
      const r = replaceAll(b.wb, id, query, by);
      apply(b, id, { kind: 'cells', cells: r.cells });
      return r.count;
    };
    expect(change('3', '5')).toBe(3);
    expect(['A1', 'A2', 'A3', 'A4'].map((a1) => b.v(a1))).toEqual([
      serialFromDate(2026, 10, 8),
      serialFromDate(2026, 5, 5),
      serialFromDate(2026, 10, 8) + (14 * 60 + 50) / 1440,
      46505,
    ]);
    expect(change('2026', '2027')).toBe(3);
    expect(b.v('A1')).toBe(serialFromDate(2027, 10, 8));
    // With seconds a Date Time does not show, only the serial is left: no digit of it is replaced.
    apply(b, id, {
      kind: 'cells',
      cells: [
        {
          r: b.sheets[0]!.layout.rows[0]!,
          c: b.sheets[0]!.layout.cols[0]!,
          i: { n: 46303.123456 },
          f: { nf: 'datetime' },
        },
      ],
    });
    expect(replaceAll(b.wb, id, '4630', '1').count).toBe(0);
  });

  it('filters rows by values and conditions', () => {
    const b = book({
      A1: 'Name',
      B1: 'Score',
      A2: 'a',
      B2: '5',
      A3: 'b',
      B3: '9',
      A4: 'c',
      B4: '',
    });
    const s = b.sheets[0]!;
    const [r, c] = [s.layout.rows, s.layout.cols];
    apply(b, s.id, {
      kind: 'layout',
      changes: [
        {
          k: 'filter',
          filter: {
            r1: r[0]!,
            c1: c[0]!,
            r2: r[3]!,
            c2: c[1]!,
            conds: { [c[1]!]: { op: 'gt', a: '6' } },
          },
        },
      ],
    });
    expect([...filteredOutRows(b.wb, s.id)]).toEqual([r[1], r[3]]);
    expect(columnValueCounts(b.wb, s.id, c[0]!)).toEqual([
      { text: 'a', count: 1, kept: true },
      { text: 'b', count: 1, kept: true },
      { text: 'c', count: 1, kept: true },
    ]);
    expect(columnValueCounts(b.wb, s.id, c[1]!)).toEqual([
      { text: '5', count: 1, kept: true },
      { text: '9', count: 1, kept: true },
      { text: '', count: 1, kept: true },
    ]);
    expect(columnValueCounts(b.wb, s.id, 'gone')).toEqual([]);
    expect(columnValueCounts(b.wb, 'nope', c[0]!)).toEqual([]);
    expect([...filteredOutRows(b.wb, 'nope')]).toEqual([]);
    apply(b, s.id, { kind: 'layout', changes: [{ k: 'filterCond', col: c[1]!, cond: null }] });
    expect(filteredOutRows(b.wb, s.id).size).toBe(0);
    // A malformed condition stored before writes were checked filters nothing, never throwing.
    apply(b, s.id, {
      kind: 'layout',
      changes: [{ k: 'filterCond', col: c[0]!, cond: { values: 5, a: 7 } as never }],
    });
    expect(filteredOutRows(b.wb, s.id).size).toBe(0);
    expect(columnValueCounts(b.wb, s.id, c[0]!).every((v) => v.kept)).toBe(true);
  });
  // sheet.md "Filter": the same rows for everyone, whatever locale each reads numbers and dates in.
  it('keeps the same rows in every locale for a filter one person made', () => {
    const b = book({
      A1: 'Due',
      A2: '8/10/2026',
      A3: '10/8/2026',
      B1: 'Cost',
      B2: '1.5',
      B3: '1234',
    });
    const s = b.sheets[0]!;
    const [r, c] = [s.layout.rows, s.layout.cols];
    const filter = (conds: Record<string, FilterCondition>) => {
      apply(b, s.id, {
        kind: 'layout',
        changes: [{ k: 'filter', filter: { r1: r[0]!, c1: c[0]!, r2: r[2]!, c2: c[1]!, conds } }],
      });
      return ['en-GB', 'en-US', 'de-DE', 'ja-JP'].map((locale) => {
        const wb = new Workbook({ sheets: b.sheets, locale });
        return [...filteredOutRows(wb, s.id)];
      });
    };
    // Someone in the US ticks 8 October, as they see it.
    for (const out of filter({ [c[0]!]: { values: ['10/08/2026'], valuesIn: 'en-US' } }))
      expect(out).toEqual([r[2]]);
    const jp = new Workbook({ sheets: b.sheets, locale: 'ja-JP' });
    expect(columnValueCounts(jp, s.id, c[0]!)).toEqual([
      { text: '2026/08/10', count: 1, kept: false },
      { text: '2026/10/08', count: 1, kept: true },
    ]);
    const typed = (op: FilterCondition['op'], text: string, locale: string) => {
      const a = conditionValueOf(text, op, locale);
      return { a, out: filter({ [op === 'gt' ? c[1]! : c[0]!]: { op, a } }) };
    };
    const de = typed('gt', '1.234,5', 'de-DE');
    expect(de.a).toBe('1234.5');
    for (const out of de.out) expect(out).toEqual([r[1], r[2]]);
    const more = typed('gt', '1,5', 'de-DE');
    for (const out of more.out) expect(out).toEqual([r[1]]);
    const on = typed('dateOn', '10/8/2026', 'en-US');
    expect(on.a).toBe('2026-10-08');
    for (const out of on.out) expect(out).toEqual([r[2]]);
  });
  it('shows a stored condition value as its reader writes it, and keeps it when saved again', () => {
    for (const [op, stored, de] of [
      ['gt', '1.234', '1,234'],
      ['dateOn', '2026-10-08', '08.10.2026'],
      ['dateOn', '2026-10-08 14:30:00', '08.10.2026, 14:30'],
      ['dateOn', '2026-10-08 14:30:15', '2026-10-08 14:30:15'],
      ['eq', 'Done', 'Done'],
      ['contains', '1.234', '1.234'],
      [undefined, '1.5', '1.5'],
    ] as const) {
      expect(conditionValueText(stored, op, 'de-DE')).toBe(de);
      expect(conditionValueOf(de, op, 'de-DE')).toBe(stored);
    }
    // One stored as typed, before it was kept plain, still reads in the viewer's locale.
    expect(conditionMatches({ op: 'gt', a: '1,000' }, 1500, '1500', 'en-GB')).toBe(true);
    expect(isFilterCondition({ values: ['a'], valuesIn: 'en-GB' })).toBe(true);
    expect(isFilterCondition({ values: ['a'], valuesIn: 'not a locale' })).toBe(false);
  });
  it.each([
    [{ values: ['a'] }, 'a', 'a', true],
    [{ values: ['a'] }, 'b', 'b', false],
    [{ op: 'empty' }, null, '', true],
    [{ op: 'notEmpty' }, null, '', false],
    [{ op: 'contains', a: 'PP' }, 'apple', 'apple', true],
    [{ op: 'notContains', a: 'x' }, 'apple', 'apple', true],
    [{ op: 'startsWith', a: 'ap' }, 'apple', 'apple', true],
    [{ op: 'endsWith', a: 'le' }, 'apple', 'apple', true],
    [{ op: 'exactly', a: 'Apple' }, 'apple', 'apple', true],
    [{ op: 'dateBefore', a: '2026-10-08' }, 46302, '', true],
    [{ op: 'dateAfter', a: '2026-10-08' }, 46304.5, '', true],
    [{ op: 'dateOn', a: '2026-10-08' }, 46303.9, '', true],
    [{ op: 'gt', a: '3' }, 4, '4', true],
    [{ op: 'gte', a: '4' }, 4, '4', true],
    [{ op: 'lt', a: '3' }, 4, '4', false],
    [{ op: 'lte', a: '4' }, 4, '4', true],
    [{ op: 'between', a: '5', b: '1' }, 4, '4', true],
    [{ op: 'eq', a: '4' }, 4, '4', true],
    [{ op: 'eq', a: 'x' }, 'X', 'x', true],
    [{ op: 'neq', a: '4' }, 4, '4', false],
    [{ op: 'neq', a: 'y' }, 'x', 'x', true],
    [{ op: 'gt', a: 'x' }, 4, '4', false],
    [{}, 'x', 'x', true],
  ])('condition %j on %j', (cond, v, shown, ok) => {
    expect(conditionMatches(cond as never, v as never, shown, 'en-GB')).toBe(ok);
  });
  it("carries the sheet's look into the model", () => {
    const b = book({ A1: '1' });
    const s = b.sheets[0]!;
    expect(renderWindow(b.wb, s.id, { width: 200, height: 60 }, 'en-GB')!.hideGrid).toBeUndefined();
    apply(b, s.id, {
      kind: 'layout',
      changes: [{ k: 'options', showGrid: false, showHeaders: false }],
    });
    const m = renderWindow(b.wb, s.id, { width: 200, height: 60 }, 'en-GB')!;
    expect([m.hideGrid, m.hideHeaders]).toEqual([true, true]);
  });
  it('renders the top-left window with formats and merges', () => {
    const b = book({ A1: 'Title', B2: '=1/0', C3: '3' });
    const s = b.sheets[0]!;
    const [r, c] = [s.layout.rows, s.layout.cols];
    apply(b, s.id, {
      kind: 'layout',
      changes: [
        { k: 'merge', range: { r1: r[0]!, c1: c[0]!, r2: r[0]!, c2: c[1]! } },
        { k: 'hide', axis: 'r', ids: [r[1]!], hidden: true },
        { k: 'freeze', rows: 1 },
      ],
      cells: [
        {
          r: r[0]!,
          c: c[0]!,
          f: {
            b: true,
            i: true,
            u: true,
            st: true,
            fc: '#111111',
            bg: '#eeeeee',
            fs: 18,
            wr: 'w',
            ha: 'c',
            va: 'm',
            bt: { w: 1, s: 'solid', c: '#000000' },
            br: { w: 1, s: 'solid', c: '#000000' },
            bb: { w: 1, s: 'solid', c: '#000000' },
            bl: { w: 1, s: 'solid', c: '#000000' },
          },
        },
      ],
    });
    const m = renderWindow(b.wb, s.id, { width: 250, height: 60 }, 'en')!;
    expect(m.colLabels).toEqual(['A', 'B', 'C']);
    expect(m.rowLabels).toEqual(['1', '3', '4']);
    expect(m.frozenRows).toBe(1);
    expect(m.cells[0]).toMatchObject({
      text: 'Title',
      colSpan: 2,
      rowSpan: 1,
      bold: true,
      fill: '#eeeeee',
      align: 'c',
      valign: 'm',
    });
    expect(m.cells.find((x) => x.text === '3')).toMatchObject({ r: 1, c: 2, align: 'r' });
    expect(renderWindow(b.wb, 'nope', { width: 1, height: 1 }, 'en')).toBeUndefined();
    const errs = renderWindow(
      book({ A1: '=1/0' }).wb,
      'sheet0xx',
      { width: 100, height: 30 },
      'en',
    )!;
    expect(errs.cells[0]!.error).toBe(true);
  });
  it('reads typed inputs and shows them back', () => {
    const b = book({ A1: "'012" });
    const ctxOf = b.wb.ctxFor(b.sheets[0]!.id);
    expect(readTypedInput('x'.repeat(10_001), 'en', ctxOf)).toMatchObject({
      kind: 'invalid',
      reason: 'input_too_long',
    });
    expect(readTypedInput(`=${'1+'.repeat(4001)}`, 'en', ctxOf)).toMatchObject({
      kind: 'invalid',
      reason: 'too_long',
    });
    expect(readTypedInput('=1', 'en', ctxOf, true)).toEqual({ kind: 'value', input: { s: '=1' } });
    expect(inputAsText(undefined, ctxOf)).toBe('');
    expect(inputAsText({ b: true }, ctxOf)).toBe('TRUE');
    expect(inputAsText({ n: 0.1 + 0.2 }, ctxOf)).toBe('0.3');
    expect(inputAsText({ s: 'x' }, ctxOf)).toBe('x');
  });
});

describe('render models for a tab', () => {
  it('builds one model per framed sheet', async () => {
    const { renderModelsForTab, sheetFramesOf } = await import('./engine/render');
    const { sheetToJson } = await import('./sheet-json');
    const b = book({ A1: '=1+1' });
    const json = b.sheets.map(sheetToJson);
    const frames = sheetFramesOf([
      {
        type: 'shape',
        shape: 'plan-sheet',
        width: 300,
        height: 200,
        planSheet: { sheetId: b.sheets[0]!.id },
      },
      { type: 'shape', shape: 'plan-sheet', planSheet: { sheetId: b.sheets[0]!.id } },
      { type: 'shape', shape: 'rect' },
    ]);
    expect(frames).toHaveLength(2);
    const models = renderModelsForTab(json, frames, { now: () => 1 });
    expect(models.get(b.sheets[0]!.id)!.cells[0]!.text).toBe('2');
    expect(renderModelsForTab([], frames).size).toBe(0);
    expect(renderModelsForTab(json, [{ sheetId: 'nope0000', width: 10, height: 10 }]).size).toBe(0);
  });
});
