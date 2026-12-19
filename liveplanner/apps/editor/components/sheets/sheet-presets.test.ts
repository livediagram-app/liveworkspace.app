import { describe, expect, it } from 'vitest';
import { cellKey, type Cell, type SheetLayout } from '@liveplanner/sheets';
import { headerRows, sheetPresets, SHEET_PRESET_IDS } from './sheet-presets';

// docs/specs/026-plan/configure.md "Sheet presets": settings only, the header row read from the sheet, one write.

const layout = (over: Partial<SheetLayout> = {}): SheetLayout => ({
  rows: Array.from({ length: 20 }, (_, i) => `r${i}`),
  cols: Array.from({ length: 6 }, (_, i) => `c${i}`),
  ...over,
});
const text = (s: string): Cell => ({ input: { s } });
const cells = (entries: [number, number, Cell][]) =>
  new Map(entries.map(([r, c, cell]) => [cellKey(`r${r}`, `c${c}`), cell]));

describe('headerRows', () => {
  it('is row 1 on an empty sheet', () => {
    expect(headerRows(layout(), new Map())).toBe(1);
  });

  it("finds a template's header under its title and subtitle", () => {
    const at = cells([
      [0, 0, text('Budget')],
      [1, 0, text('Example figures')],
      [3, 0, text('Category')],
      [3, 1, text('Item')],
      [4, 0, text('Rent')],
    ]);
    expect(headerRows(layout(), at)).toBe(4);
  });

  it('skips blank text, and a lone header with nothing under it', () => {
    const at = cells([
      [0, 0, text(' ')],
      [0, 1, text('')],
      [2, 0, text('A')],
      [2, 1, text('B')],
    ]);
    expect(headerRows(layout(), at)).toBe(1);
  });

  it('counts numbers, booleans and formulas as filled', () => {
    const at = cells([
      [0, 0, { input: { n: 1 } }],
      [0, 1, { input: { b: true } }],
      [1, 0, { format: {} }],
      [1, 1, { input: { n: 2 } }],
    ]);
    expect(headerRows(layout(), at)).toBe(1);
  });
});

describe('sheetPresets', () => {
  it('offers the six in their fixed order', () => {
    expect(sheetPresets(layout(), new Map()).map((p) => p.id)).toEqual([...SHEET_PRESET_IDS]);
  });

  it('writes settings only: options and freeze, never a cell', () => {
    for (const p of sheetPresets(layout(), new Map())) {
      expect(p.write.kind).toBe('layout');
      expect('cells' in p.write).toBe(false);
      const ks = p.write.kind === 'layout' ? p.write.changes.map((c) => c.k) : [];
      expect(ks).toEqual(['options', 'freeze']);
    }
  });

  it('freezes through the header it found, and says why', () => {
    const at = cells([
      [3, 0, text('Task')],
      [3, 1, text('Owner')],
      [4, 0, text('Write')],
    ]);
    const tracker = sheetPresets(layout(), at).find((p) => p.id === 'tracker')!;
    expect(tracker.reason).toBe('Your header is row 4');
    expect(tracker.write).toMatchObject({ changes: [{}, { k: 'freeze', rows: 4, cols: 1 }] });
    const page = sheetPresets(layout(), at).find((p) => p.id === 'clean-page')!;
    expect(page.reason).toBeUndefined();
    expect(page.write).toMatchObject({ changes: [{}, { k: 'freeze', rows: 0, cols: 0 }] });
  });

  it('keeps within a small sheet, never freezing all of it', () => {
    const small = layout({ rows: ['r0'], cols: ['c0', 'c1'] });
    const inventory = sheetPresets(small, new Map()).find((p) => p.id === 'inventory')!;
    expect(inventory.write).toMatchObject({ changes: [{}, { k: 'freeze', rows: 0, cols: 1 }] });
  });

  it('marks the one the sheet is set up as now', () => {
    const plain = sheetPresets(layout({ frozenRows: 1 }), new Map());
    expect(plain.filter((p) => p.active).map((p) => p.id)).toEqual(['simple-list']);
    const budget = sheetPresets(
      layout({ frozenRows: 1, showGrid: false, showHeaders: false }),
      new Map(),
    );
    expect(budget.filter((p) => p.active).map((p) => p.id)).toEqual(['budget']);
    const roomy = sheetPresets(
      layout({ showGrid: false, showHeaders: false, colWidth: 160, rowHeight: 36 }),
      new Map(),
    );
    expect(roomy.filter((p) => p.active).map((p) => p.id)).toEqual(['clean-page']);
    const compact = sheetPresets(
      layout({ colWidth: 100, rowHeight: 24, frozenRows: 1, frozenCols: 2 }),
      new Map(),
    );
    expect(compact.filter((p) => p.active).map((p) => p.id)).toEqual(['inventory']);
    // Sized by hand: none.
    expect(sheetPresets(layout({ colWidth: 133 }), new Map()).some((p) => p.active)).toBe(false);
  });

  it('sets the cell size as Cells does', () => {
    const roomy = sheetPresets(layout(), new Map()).find((p) => p.id === 'roomy-entry')!;
    expect(roomy.write).toMatchObject({
      changes: [
        { k: 'options', colWidth: 160, rowHeight: 36, showGrid: true, showHeaders: true },
        { k: 'freeze' },
      ],
    });
    const list = sheetPresets(layout(), new Map()).find((p) => p.id === 'simple-list')!;
    const options = list.write.kind === 'layout' ? list.write.changes[0] : null;
    expect(options).toMatchObject({ k: 'options', showGrid: true, showHeaders: true });
    expect(options).toMatchObject({ colWidth: null, rowHeight: null });
  });
});
