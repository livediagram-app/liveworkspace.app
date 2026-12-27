import { describe, expect, it } from 'vitest';
import { book, makeSheets } from './testing/book';
import { applySheetWrite, type SheetWrite } from './store';
import { clipFromRange, clipToHtml, clipToTsv, readPastedHtml, readPastedText } from './clipboard';
import { pasteClip, pasteCut, pasteExternal } from './commands-paste';
import { readRange, writeRows } from './a1-io';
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
const seeded = () => {
  let s = 5;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

describe('copy and paste', () => {
  it('copies three ways and pastes its own cells with formulas shifted', () => {
    const b = book({ A1: '1', A2: '2', B1: '=A1*2', B2: 'x' });
    const id = b.sheets[0]!.id;
    apply(b, id, {
      kind: 'cells',
      cells: [
        {
          r: b.sheets[0]!.layout.rows[0]!,
          c: b.sheets[0]!.layout.cols[1]!,
          f: {
            b: true,
            fc: '#ff0000',
            ha: 'c',
            i: true,
            u: true,
            st: true,
            bg: '#00ff00',
            ff: 'space-grotesk',
            fs: 14,
          },
        },
      ],
    });
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 0, r2: 1, c2: 1 })!;
    expect(clip.values).toEqual([
      ['1', '2'],
      ['2', 'x'],
    ]);
    expect(
      clipToTsv([
        ['a', 'b\tc'],
        ['"', ''],
      ]),
    ).toBe('a\t"b\tc"\n""""\t');
    const html = clipToHtml(clip);
    expect(html).toContain(
      `<td style="font-weight:bold;font-style:italic;text-decoration:underline line-through;color:#ff0000;background-color:#00ff00;text-align:center;font-family:'Space Grotesk';font-size:14pt">2</td>`,
    );
    const p = pasteClip(b.wb, id, { r1: 4, c1: 0, r2: 4, c2: 0 }, clip, 'all', seeded())!;
    apply(b, id, p.edits[0]!.write);
    expect(b.v('B5')).toBe(2);
    expect(
      inputAsText(
        b.sheets[0]!.cells.get(cellKey(b.sheets[0]!.layout.rows[4]!, b.sheets[0]!.layout.cols[1]!))!
          .input,
        b.wb.ctxFor(id),
      ),
    ).toBe('=A5*2');
    const vals = pasteClip(b.wb, id, { r1: 8, c1: 0, r2: 8, c2: 0 }, clip, 'values')!;
    apply(b, id, vals.edits[0]!.write);
    expect(b.v('B9')).toBe(2);
    const fmts = pasteClip(b.wb, id, { r1: 8, c1: 3, r2: 8, c2: 3 }, clip, 'formats')!;
    apply(b, id, fmts.edits[0]!.write);
    expect(b.v('E9')).toBeNull();
    expect(clipFromRange(b.wb, 'nope', { r1: 0, c1: 0, r2: 0, c2: 0 })).toBeNull();
    expect(pasteClip(b.wb, 'nope', { r1: 0, c1: 0, r2: 0, c2: 0 }, clip, 'all')).toBeNull();
  });
  // sheet.md "Clipboard": Paste Values Only pastes the values, not what their formats show.
  it('pastes values only as the cells hold them, never rounded or retyped by their format', () => {
    const b = book({
      A1: '=1/3',
      A2: "'00123",
      A3: '£1234.56',
      A4: '=1/0',
      A5: "'TRUE",
      A6: 'TRUE',
    });
    const id = b.sheets[0]!.id;
    const { rows, cols } = b.sheets[0]!.layout;
    apply(b, id, {
      kind: 'cells',
      cells: [
        { r: rows[0]!, c: cols[0]!, f: { nf: 'number', dp: 2 } },
        { r: rows[2]!, c: cols[0]!, f: { nf: 'currency', cur: '£', dp: 0 } },
      ],
    });
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 0, r2: 6, c2: 0 })!;
    expect(clip.values.map((r) => r[0])).toEqual([
      '0.33',
      '00123',
      '£1,235',
      '#DIV/0!',
      'TRUE',
      'TRUE',
      '',
    ]);
    // Through the clipboard's JSON, as the editor carries it.
    const carried = JSON.parse(JSON.stringify(clip)) as typeof clip;
    const p = pasteClip(b.wb, id, { r1: 0, c1: 2, r2: 0, c2: 2 }, carried, 'values')!;
    apply(b, id, p.edits[0]!.write);
    expect(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'].map((a) => b.v(a))).toEqual([
      1 / 3,
      '00123',
      1234.56,
      '#DIV/0!',
      'TRUE',
      true,
      null,
    ]);
    // A clip copied before it carried values pastes what it showed, read as typed.
    const { raw: _raw, ...old } = carried;
    const q = pasteClip(b.wb, id, { r1: 0, c1: 3, r2: 0, c2: 3 }, old, 'values')!;
    apply(b, id, q.edits[0]!.write);
    expect(b.v('D1')).toBe(0.33);
  });

  it('tiles to fill a selection that is a whole multiple, and grows the grid', () => {
    const b = book({ A1: '7' }, { rows: 3, cols: 2 });
    const id = b.sheets[0]!.id;
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 0, r2: 0, c2: 0 })!;
    const tiled = pasteClip(b.wb, id, { r1: 0, c1: 1, r2: 2, c2: 1 }, clip, 'all')!;
    apply(b, id, tiled.edits[0]!.write);
    expect([b.v('B1'), b.v('B3')]).toEqual([7, 7]);
    const big = pasteExternal(
      b.wb,
      id,
      { r1: 2, c1: 1, r2: 2, c2: 1 },
      [
        ['1', '2', '3'],
        ['4', '5', '6'],
      ],
      'all',
      seeded(),
    )!;
    apply(b, id, big.edits[0]!.write);
    expect(b.sheets[0]!.layout.rows).toHaveLength(4);
    expect(b.sheets[0]!.layout.cols).toHaveLength(4);
    expect(b.v('D4')).toBe(6);
    expect(big.truncated).toBe(false);
  });
  it('takes a paste of more rows than a spread call holds, truncated to the sheet', () => {
    const b = book({ A1: '7' }, { rows: 3, cols: 2 });
    const id = b.sheets[0]!.id;
    const rows = Array.from({ length: 150_000 }, (_, i) => [String(i)]);
    const pasted = pasteExternal(b.wb, id, { r1: 0, c1: 0, r2: 0, c2: 0 }, rows, 'all', seeded());
    expect(pasted?.truncated).toBe(true);
  });
  it('pastes formulas copied on another tab shifted, not as #REF!', () => {
    const a = book({ A1: '1', B1: '=A1*2', C1: '=$A$1+Notes!B2', D1: 'x' });
    // A sheet on another tab: its own id, row and column ids, and a Notes sheet beside it.
    const [here, notes] = makeSheets({ Here: {}, Notes: { B2: '7' } }).map((s, i) => ({
      ...s,
      id: `other${i}xx`,
      tabId: 'tab2',
    }));
    const wb = new Workbook({ sheets: [here!, notes!], locale: 'en-GB' });
    const clip = clipFromRange(a.wb, a.sheets[0]!.id, { r1: 0, c1: 0, r2: 0, c2: 3 })!;
    expect(clip.formulas?.[0]).toEqual([null, '=A1*2', '=$A$1+Notes!B2', null]);
    const p = pasteClip(wb, here!.id, { r1: 3, c1: 0, r2: 3, c2: 0 }, clip, 'all')!;
    const write = p.edits[0]!.write;
    if (write.kind !== 'cells') throw new Error(write.kind);
    const ctx = wb.ctxFor(here!.id);
    expect(write.cells.map((ch) => inputAsText(ch.i ?? undefined, ctx))).toEqual([
      '1',
      '=A4*2',
      '=$A$1+Notes!B5',
      'x',
    ]);
    // A clip with no formulas carries none.
    expect(clipFromRange(a.wb, a.sheets[0]!.id, { r1: 0, c1: 3, r2: 0, c2: 3 })!.formulas).toBe(
      undefined,
    );
  });

  it('moves cut cells, and formulas follow them', () => {
    const b = book({
      'Sheet 1': { A1: '5', A2: '=A1*2', C1: '=SUM(A1:A2)' },
      Other: { A1: "='Sheet 1'!A1" },
    });
    const id = b.sheets[0]!.id;
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 0, r2: 1, c2: 0 }, true)!;
    const p = pasteCut(b.wb, id, { r: 4, c: 1 }, clip)!;
    for (const e of p.edits) apply(b, e.sheetId, e.write);
    expect([b.v('A1'), b.v('B5'), b.v('B6'), b.v('C1')]).toEqual([null, 5, 10, 15]);
    expect(b.v('A1', 'Other')).toBe(5);
    const other = b.sheets[1]!;
    const text = inputAsText(
      other.cells.get(cellKey(other.layout.rows[0]!, other.layout.cols[0]!))!.input,
      b.wb.ctxFor(other.id),
    );
    expect(text).toBe("='Sheet 1'!B5");
    // Cut to another sheet.
    const clip2 = clipFromRange(b.wb, id, { r1: 4, c1: 1, r2: 4, c2: 1 }, true)!;
    const p2 = pasteCut(b.wb, other.id, { r: 3, c: 3 }, clip2)!;
    for (const e of p2.edits) apply(b, e.sheetId, e.write);
    expect(b.v('D4', 'Other')).toBe(5);
    expect(b.v('B6')).toBe(10);
    expect(pasteCut(b.wb, 'nope', { r: 0, c: 0 }, clip2)).toBeNull();
  });
  it('puts a cut cell over a formula that read it, which goes as any cell pasted over does', () => {
    const b = book({ A1: '5', B1: '=A1*2', C1: '=A1' });
    const id = b.sheets[0]!.id;
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 0, r2: 0, c2: 0 }, true)!;
    for (const e of pasteCut(b.wb, id, { r: 0, c: 1 }, clip)!.edits) apply(b, id, e.write);
    expect([b.v('A1'), b.v('B1'), b.v('C1')]).toEqual([null, 5, 5]);
  });
  it('keeps a formula cut to another sheet reading the cells it read', () => {
    const b = book({
      'Sheet 1': { A1: '5', A2: '6', B1: '=A1+SUM(A1:A2)+Other!A1', B2: '=B1' },
      Other: { A1: '100' },
    });
    const id = b.sheets[0]!.id;
    const other = b.sheets[1]!.id;
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 1, r2: 1, c2: 1 }, true)!;
    for (const e of pasteCut(b.wb, other, { r: 0, c: 3 }, clip)!.edits)
      apply(b, e.sheetId, e.write);
    expect([b.v('D1', 'Other'), b.v('D2', 'Other')]).toEqual([116, 116]);
    const at = b.sheets[1]!;
    const text = (r: number) =>
      inputAsText(
        at.cells.get(cellKey(at.layout.rows[r]!, at.layout.cols[3]!))!.input,
        b.wb.ctxFor(at.id),
      );
    expect(text(0)).toBe("='Sheet 1'!A1+SUM('Sheet 1'!A1:A2)+A1");
    expect(text(1)).toBe('=D1');
  });
  it('pastes the cells that were cut or copied after rows move under them', () => {
    const start = () => book({ A1: '1', A2: '2', A3: '=A2*10', A5: 'keep' });
    const insertAbove = (b: ReturnType<typeof start>) =>
      apply(b, b.sheets[0]!.id, {
        kind: 'layout',
        changes: [{ k: 'insertRows', after: null, ids: ['new'] }],
      });
    const range = { r1: 1, c1: 0, r2: 2, c2: 0 };
    const cut = start();
    const id = cut.sheets[0]!.id;
    const clip = clipFromRange(cut.wb, id, range, true)!;
    insertAbove(cut);
    for (const e of pasteCut(cut.wb, id, { r: 0, c: 2 }, clip)!.edits) apply(cut, id, e.write);
    expect([cut.v('C1'), cut.v('C2')]).toEqual([2, 20]);
    expect([cut.v('A2'), cut.v('A3'), cut.v('A4'), cut.v('A6')]).toEqual([1, null, null, 'keep']);
    const copied = start();
    const copy = clipFromRange(copied.wb, id, range)!;
    insertAbove(copied);
    const paste = (r: number) => {
      const at = { r1: r, c1: 1, r2: r, c2: 1 };
      for (const e of pasteClip(copied.wb, id, at, copy, 'all')!.edits) apply(copied, id, e.write);
    };
    paste(2);
    expect([copied.v('B3'), copied.v('B4')]).toEqual([2, 20]);
    // Its row deleted since: the formula as it was copied, one below the cell it read.
    apply(copied, id, {
      kind: 'layout',
      changes: [{ k: 'deleteRows', ids: copy.from.rowIds! }],
    });
    paste(6);
    expect([copied.v('B7'), copied.v('B8')]).toEqual([2, 20]);
  });
  it('pastes overlapping cut moves without losing cells', () => {
    const b = book({ A1: '1', A2: '2' });
    const id = b.sheets[0]!.id;
    const clip = clipFromRange(b.wb, id, { r1: 0, c1: 0, r2: 1, c2: 0 }, true)!;
    for (const e of pasteCut(b.wb, id, { r: 1, c: 0 }, clip)!.edits) apply(b, id, e.write);
    expect([b.v('A1'), b.v('A2'), b.v('A3')]).toEqual([null, 1, 2]);
  });
  it('reads pasted HTML tables', () => {
    const rows = readPastedHtml(
      '<html><body><table><tr><th style="font-weight:700">Name</th><td colspan="2"><b>Wide</b></td></tr>' +
        '<tr><td rowspan="2" style="color: rgb(255, 0, 0); background-color:#ffffff">Tall</td><td>a&amp;b</td><td><span style="text-decoration: underline">u</span></td></tr>' +
        '<tr><td style="text-align:right;font-style:italic">x<br>y</td><td style="background:#abc">&#9733; &#x41; &nbsp;q &bogus;</td></tr></table></body></html>',
    )!;
    expect(rows.map((r) => r.map((c) => c.text))).toEqual([
      ['Name', 'Wide', ''],
      ['Tall', 'a&b', 'u'],
      ['', 'x\ny', '★ A  q &bogus;'],
    ]);
    expect(rows[0]![0]!.format).toEqual({ b: true });
    expect(rows[0]![1]!.format).toEqual({ b: true });
    expect(rows[1]![0]!.format).toEqual({ fc: '#ff0000' });
    expect(rows[1]![2]!.format).toEqual({ u: true });
    expect(rows[2]![1]!.format).toEqual({ ha: 'r', i: true });
    expect(rows[2]![2]!.format).toEqual({ bg: '#aabbcc' });
    expect(readPastedHtml('<p>no table</p>')).toBeNull();
    expect(readPastedHtml('<table></table>')).toBeNull();
    expect(
      readPastedHtml(
        '<table><td><i>i</i><s>s</s><u>u</u></td><td style="color:blue;text-align:left;text-decoration-line:line-through">c</td><td style="text-align:center;color:black">c</td></table>',
      )![0]!.map((c) => c.format),
    ).toEqual([{ i: true, u: true, st: true }, { fc: '#0000ff', ha: 'l', st: true }, { ha: 'c' }]);
  });
  // Google Sheets puts each cell's value and formula in attributes, where a browser may leave a `>` unescaped.
  it('reads a Google Sheets cell whose attributes hold a >', () => {
    const rows = readPastedHtml(
      '<google-sheets-html-origin><table><tbody><tr>' +
        '<td style="background-color:#ffff00;" data-sheets-value="{&quot;1&quot;:2,&quot;2&quot;:&quot;a>b&quot;}">a&gt;b</td>' +
        '<td style="text-align:right;" data-sheets-formula="=IF(R[0]C[-1]>2,1,0)">12</td>' +
        '<td data-x=\'it>s\' title="q">ok</td></tr></tbody></table>',
    )!;
    expect(rows.map((r) => r.map((c) => c.text))).toEqual([['a>b', '12', 'ok']]);
    expect(rows[0]![0]!.format).toEqual({ bg: '#ffff00' });
    expect(rows[0]![1]!.format).toEqual({ ha: 'r' });
    // An unclosed quote ends the tag at its first > , as a browser recovers.
    expect(
      readPastedHtml('<table><tr><td title="oops>x</td></tr></table>')![0]!.map((c) => c.text),
    ).toEqual(['x']);
  });
  it('reads hostile pasted HTML in linear time', () => {
    const cpuMs = (fn: () => unknown) => {
      const t = process.cpuUsage();
      fn();
      const d = process.cpuUsage(t);
      return (d.user + d.system) / 1000;
    };
    const N = 20_000;
    for (const html of [
      `<table><tr>${'<td title="x>a</td>'.repeat(N)}</tr></table>`,
      `<table><tr>${"<td title='x>a</td>".repeat(N)}</tr></table>`,
      `<table><tr><td>${'<a'.repeat(N)}>`,
      `<table><tr>${'<td a=b c = "d>e" f>g</td>'.repeat(N)}</tr></table>`,
    ])
      expect(cpuMs(() => readPastedHtml(html))).toBeLessThan(1000);
  });
  // Excel writes a cell's line break as <br> and indents the next line's source.
  it('drops the source indent after an Excel line break', () => {
    expect(
      readPastedHtml('<table><tr><td>Two<br>\n    lines</td></tr></table>')![0]![0]!.text,
    ).toBe('Two\nlines');
  });
  it('reads pasted text', () => {
    expect(readPastedText('a\tb\nc\td\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
    expect(readPastedText('a,b\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
    expect(readPastedText('one\ntwo, three')).toEqual([['one'], ['two, three']]);
    expect(readPastedText('')).toEqual([['']]);
  });
  // A sentence pasted on a cell stays in that cell: one line is never read as commas, only as tabs.
  it('keeps one pasted line with a comma in one cell', () => {
    expect(readPastedText('Thanks, Sam')).toEqual([['Thanks, Sam']]);
    expect(readPastedText('Thanks, Sam\n')).toEqual([['Thanks, Sam']]);
    expect(readPastedText('a\tb, c')).toEqual([['a', 'b, c']]);
    expect(readPastedText('"Yes" they said\tb\nc\t"d')).toEqual([
      ['"Yes" they said', 'b'],
      ['c', '"d'],
    ]);
  });
  // Two lines, not two records: one quoted record running over lines is still CSV, its quotes taken off.
  it('reads one quoted record over two lines as its cells', () => {
    expect(readPastedText('"Line one\nline two",B')).toEqual([['Line one\nline two', 'B']]);
  });
  it('pastes external rows read as typed, with formats', () => {
    const b = book({});
    const id = b.sheets[0]!.id;
    const p = pasteExternal(
      b.wb,
      id,
      { r1: 0, c1: 0, r2: 0, c2: 0 },
      [[{ text: '12%', format: { b: true } }, { text: '=1+' }, { text: '' }], ['hi']],
      'all',
    )!;
    apply(b, id, p.edits[0]!.write);
    expect([b.v('A1'), b.v('B1'), b.v('A2')]).toEqual([0.12, '=1+', 'hi']);
    const f = pasteExternal(
      b.wb,
      id,
      { r1: 0, c1: 0, r2: 0, c2: 0 },
      [[{ text: 'z', format: { i: true } }]],
      'formats',
    )!;
    apply(b, id, f.edits[0]!.write);
    expect(b.v('A1')).toBe(0.12);
    const v = pasteExternal(
      b.wb,
      id,
      { r1: 0, c1: 0, r2: 0, c2: 0 },
      [[{ text: 'x', format: { i: true } }]],
      'values',
    )!;
    apply(b, id, v.edits[0]!.write);
    expect(b.v('A1')).toBe('x');
    expect(pasteExternal(b.wb, id, { r1: 0, c1: 0, r2: 0, c2: 0 }, [], 'all')).toBeNull();
  });
});

describe('agents', () => {
  it('reads text that looks like something else so that writing it back keeps it text', () => {
    const b = book({
      A1: "'00123",
      B1: "'=1+1",
      A2: "'TRUE",
      B2: "'8/10/2026",
      A3: 'Tea',
      B3: '=1+1',
    });
    const id = b.sheets[0]!.id;
    const r = readRange(b.wb, id, 'A1:B3');
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((row) => row.map((c) => c.input))).toEqual([
      ["'00123", "'=1+1"],
      ["'TRUE", "'8/10/2026"],
      ['Tea', '=1+1'],
    ]);
    expect(r.rows[0]![0]).toMatchObject({ value: '00123', display: '00123' });
    const w = writeRows(
      b.wb,
      id,
      'A1',
      r.rows.map((row) => row.map((c) => c.input)),
    );
    if (!w.ok) throw new Error(w.error);
    apply(b, id, w.write);
    expect([b.v('A1'), b.v('B1'), b.v('A2'), b.v('B2'), b.v('A3'), b.v('B3')]).toEqual([
      '00123',
      '=1+1',
      'TRUE',
      '8/10/2026',
      'Tea',
      2,
    ]);
  });
  it('reads ranges with inputs, values and what they show', () => {
    const b = book({ A1: '1', B1: '=A1*2', A2: '12%', B2: '=1/0' });
    const id = b.sheets[0]!.id;
    const r = readRange(b.wb, id);
    expect(r).toMatchObject({ ok: true, range: 'A1:B2', truncated: false });
    if (r.ok) {
      expect(r.rows[0]![1]).toEqual({ input: '=A1*2', value: 2, display: '2' });
      expect(r.rows[1]![0]).toEqual({ input: '0.12', value: 0.12, display: '12.00%' });
      expect(r.rows[1]![1]!.value).toBe('#DIV/0!');
    }
    expect(readRange(b.wb, id, 'A1')).toMatchObject({ ok: true, range: 'A1' });
    expect(readRange(b.wb, id, 'nonsense')).toEqual({ ok: false, error: 'range_invalid' });
    expect(readRange(b.wb, 'nope')).toEqual({ ok: false, error: 'sheet_not_found' });
    const wide = readRange(b.wb, id, 'A1:L30');
    expect(wide.ok && wide.truncated).toBe(false);
  });
  it('caps a read', () => {
    const b = book({}, { rows: 10_000, cols: 2 });
    const r = readRange(b.wb, b.sheets[0]!.id, 'A1:B10000');
    expect(r.ok && r.truncated).toBe(true);
    expect(r.ok && r.rows.length).toBe(2500);
    expect(r.ok && r.rest).toBe('A2501:B10000');
    expect(readRange(b.wb, b.sheets[0]!.id, 'A1:B10')).not.toHaveProperty('rest');
  });
  it('writes rows from a cell, growing the grid', () => {
    const b = book({}, { rows: 2, cols: 2 });
    const id = b.sheets[0]!.id;
    const w = writeRows(
      b.wb,
      id,
      'B2',
      [
        ['Total', '=SUM(1,2)', 3, true, null],
        ['8/10/2026', '£5'],
      ],
      seeded(),
    );
    expect(w).toMatchObject({ ok: true, range: 'B2:F3' });
    if (w.ok) apply(b, id, w.write);
    expect([b.v('C2'), b.v('D2'), b.v('E2'), b.v('B3')]).toEqual([3, 3, true, 46303]);
    expect(writeRows(b.wb, id, 'A1', [['=(']])).toMatchObject({
      ok: false,
      error: 'formula_invalid',
      at: 'A1',
    });
    expect(writeRows(b.wb, id, 'A1', [['x'.repeat(10_001)]])).toMatchObject({
      ok: false,
      why: 'The value is too long',
    });
    expect(writeRows(b.wb, id, '??', [])).toEqual({ ok: false, error: 'range_invalid' });
    expect(writeRows(b.wb, 'nope', 'A1', [])).toEqual({ ok: false, error: 'sheet_not_found' });
    const nan = writeRows(b.wb, id, 'A1', [[Infinity]]);
    expect(nan.ok && nan.write.kind).toBe('cells');
  });
});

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
