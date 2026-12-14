import { describe, expect, it } from 'vitest';
import { newSheetFrames, unboundSheetIssue } from './plan-sheet-binding';

// docs/specs/029-sheets/sheet-store.md "A Sheet element always names its sheet"; blueprint edit-operations.md
// "Sheets that name no sheet".
const sheet = (id: string, planSheet?: object) => ({
  id,
  type: 'shape',
  shape: 'plan-sheet',
  x: 0,
  y: 0,
  width: 960,
  height: 560,
  ...(planSheet ? { planSheet } : {}),
});

describe('newSheetFrames', () => {
  it('lists the Sheets a write adds or points at another sheet, never one the tab holds as it is', () => {
    const kept = sheet('a', { sheetId: 'sheet0001' });
    const moved = sheet('b', { sheetId: 'sheet0003' });
    const added = sheet('c', { sheetId: 'sheet0004' });
    const previous = [
      { type: 'shape', shape: 'plan-board' },
      kept,
      sheet('b', { sheetId: 'sheet0002' }),
    ];
    expect(newSheetFrames([kept, moved, added], previous)).toEqual([
      { id: 'b', sheetId: 'sheet0003' },
      { id: 'c', sheetId: 'sheet0004' },
    ]);
  });

  it('leaves out other elements, Sheets still being made, and Sheets with no sheet id', () => {
    expect(
      newSheetFrames(
        [
          null,
          'text',
          { type: 'shape', shape: 'plan-board' },
          sheet('t', { sheetId: 'sheet0001', start: 'blank-spreadsheet' }),
          sheet('c', { sheetId: 'sheet0002', copyOf: 'sheet0001' }),
          sheet('n'),
          sheet('e', { sheetId: '' }),
        ],
        [],
      ),
    ).toEqual([]);
  });

  it('keeps an id-less Sheet with an empty id for the sentence', () => {
    const { id: _id, ...anonymous } = sheet('x', { sheetId: 'sheet0001' });
    expect(newSheetFrames([anonymous], [])).toEqual([{ id: '', sheetId: 'sheet0001' }]);
  });
});

describe('unboundSheetIssue', () => {
  it('names the first Sheet whose sheet the plan does not hold, with how to make one', () => {
    const frames = [
      { id: 'a', sheetId: 'sheet0001' },
      { id: 'b', sheetId: 'ghost0001' },
    ];
    expect(unboundSheetIssue(frames, new Set(['sheet0001']))).toBe(
      'element "b": planSheet names sheet "ghost0001", which this plan does not hold; add_sheet (CLI "sheet add") ' +
        'makes a Sheet with its sheet, as the blank-spreadsheet template does',
    );
    expect(unboundSheetIssue([{ id: '', sheetId: 'ghost0001' }], new Set())).toMatch(
      /^a plan-sheet: planSheet names sheet "ghost0001"/,
    );
  });

  it('passes when the plan holds every sheet named', () => {
    expect(
      unboundSheetIssue([{ id: 'a', sheetId: 'sheet0001' }], new Set(['sheet0001'])),
    ).toBeNull();
    expect(unboundSheetIssue([], new Set())).toBeNull();
  });
});
