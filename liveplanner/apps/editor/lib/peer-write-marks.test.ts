import { describe, expect, it } from 'vitest';
import type { ItemsRoomOp, SheetsRoomOp } from '@liveplanner/api-schema';
import { cardWriteMarks, cellWriteMarks } from './peer-write-marks';

const by = { id: 'w', name: 'Ada', color: '#f00' };

describe('cardWriteMarks', () => {
  const op = (over: Partial<ItemsRoomOp>): ItemsRoomOp =>
    ({ kind: 'items', upserts: [{ id: 'a' }], removed: [], rev: 2, by, ...over }) as ItemsRoomOp;
  it("marks each card a person's write upserted", () => {
    expect(cardWriteMarks(op({}), 'me')).toEqual({
      by,
      tabId: 'cards',
      items: [{ id: 'card:a', kind: 'changed' }],
    });
  });
  it('marks nothing for our own write, a nameless write or a removal only', () => {
    expect(cardWriteMarks(op({}), 'w')).toBeNull();
    expect(cardWriteMarks(op({ by: undefined }), 'me')).toBeNull();
    expect(cardWriteMarks(op({ upserts: [], removed: ['a'] }), 'me')).toBeNull();
  });
  it("marks an agent's write through our own token on our own screen, named as the agent", () => {
    const marks = cardWriteMarks(op({ agent: true }), 'w');
    expect(marks?.items).toEqual([{ id: 'card:a', kind: 'changed' }]);
    expect(marks?.by).toEqual({ id: 'agent:w', name: "Ada's Agent", color: '#f00' });
  });
});

describe('cellWriteMarks', () => {
  const op = (over: Partial<SheetsRoomOp>): SheetsRoomOp => ({
    kind: 'sheets',
    sheetId: 's',
    tabId: 't',
    rev: 3,
    by,
    applied: { kind: 'cells', cells: [{ r: 'r1', c: 'c1' }] },
    ...over,
  });
  it("marks an agent's write through our own token on our own screen", () => {
    expect(cellWriteMarks(op({ agent: true }), 'w')?.items).toEqual([
      { id: 'cell:s:r1|c1', kind: 'changed' },
    ]);
    expect(cellWriteMarks(op({ agent: true }), 'w')?.by.name).toBe("Ada's Agent");
    expect(cellWriteMarks(op({}), 'w')).toBeNull();
  });
  it("marks each cell a person's write touched, on its tab", () => {
    expect(cellWriteMarks(op({}), 'me')).toEqual({
      by,
      tabId: 't',
      items: [{ id: 'cell:s:r1|c1', kind: 'changed' }],
    });
  });
  it('marks nothing for our own write, a title or a refetch', () => {
    expect(cellWriteMarks(op({}), 'w')).toBeNull();
    expect(cellWriteMarks(op({ applied: { kind: 'title', title: 'x' } }), 'me')).toBeNull();
    expect(cellWriteMarks(op({ applied: undefined, refetch: true }), 'me')).toBeNull();
  });
});
