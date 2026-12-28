import { describe, expect, it } from 'vitest';
import { book, makeSheets } from './testing/book';
import { applySheetWrite, type SheetWrite } from './store';
import { clipFromRange, clipToHtml, clipToTsv, readPastedHtml, readPastedText } from './clipboard';
import { pasteClip, pasteCut, pasteExternal } from './commands-paste';
import { readRange, writeRows } from './a1-io';
import { inputAsText } from './typed-input';
import { cellKey } from './sheet';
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
  it('runs a pasted cell down to the end of its row group at most, as rowspan 0 asks', () => {
    const rows = readPastedHtml(
      '<table><thead><tr><th rowspan="9">Team</th><th>Day</th></tr></thead>' +
        '<tbody><tr><td rowspan="0">Ops</td><td>Mon</td></tr><tr><td>Tue</td></tr></tbody>' +
        '<tfoot><tr><td>All</td><td>Wed</td></tr></tfoot></table>',
    )!;
    expect(rows.map((r) => r.map((c) => c.text))).toEqual([
      ['Team', 'Day'],
      ['Ops', 'Mon'],
      ['', 'Tue'],
      ['All', 'Wed'],
    ]);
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
