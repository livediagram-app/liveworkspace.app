import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, presetSetup, projectBoard, type Item } from '@liveplanner/items';
import { boardLook, type BoardPlace } from '../phone-board';
import { KEEP_STATUS, boardMoveFor } from '../plan-board-moves';
import { rowGrid } from './row-grid';
import { rowsKey } from './rows-keys';
import { ROWS_FOLD_PREFIX, drawnRowIds, rowSections, sectionOf } from './rows-sections';

// docs/specs/026-plan/board-layouts.md "Sections", "What a row shows", "Moving rows", "On a phone".
let n = 0;
const item = (status: string, extra: Item['fields'] = {}): Item => {
  n += 1;
  const by = { id: 'p', name: 'P', color: '#000000' };
  return {
    id: `i${n}`,
    type: 'task',
    key: n,
    rank: `a${n}`,
    fields: { title: `T${n}`, status, ...extra },
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    createdBy: by,
    updatedBy: by,
  };
};
const mapOf = (...items: Item[]) => new Map(items.map((i) => [i.id, i]));
const setup = () => ({
  ...presetSetup('blank'),
  columns: [
    { id: 'todo', status: 'todo', name: 'To do', wipLimit: 1 },
    { id: 'doing', status: 'doing', name: 'In progress' },
    { id: 'done', status: 'done', name: 'Done' },
  ],
  doneColumnId: 'done',
});
const sam = { id: 'u1', name: 'Sam', color: '#7c3aed' };

describe('rowSections', () => {
  it('makes a section per column with its count and WIP limit', () => {
    const s = setup();
    const a = item('todo');
    const b = item('todo');
    const p = projectBoard(s, mapOf(a, b), undefined, ITEM_TYPES);
    const secs = rowSections(s, p);
    expect(secs.map((x) => [x.name, x.status, x.count])).toEqual([
      ['To do', 'todo', 2],
      ['In progress', 'doing', 0],
      ['Done', 'done', 0],
    ]);
    expect(secs[0]).toMatchObject({ limit: 1, overLimit: true, columnId: 'todo' });
  });

  it('makes a section per value of a field, its rows across every column', () => {
    const s = { ...setup(), swimlaneBy: 'assignee' as const };
    const a = item('todo', { assignee: sam });
    const b = item('done', { assignee: sam });
    const c = item('doing');
    const secs = rowSections(s, projectBoard(s, mapOf(a, b, c), undefined, ITEM_TYPES));
    const samSec = secs.find((x) => x.name === 'Sam')!;
    expect(samSec.items.map((i) => i.id)).toEqual([a.id, b.id]);
    expect(samSec.status).toBe(KEEP_STATUS);
    expect(samSec.person).toEqual(sam);
    expect(secs.reduce((t, x) => t + x.count, 0)).toBe(3);
  });

  it('passes over folded sections in the drawn order', () => {
    const s = setup();
    const a = item('todo');
    const b = item('doing');
    const secs = rowSections(s, projectBoard(s, mapOf(a, b), undefined, ITEM_TYPES));
    expect(drawnRowIds(secs, new Set())).toEqual([a.id, b.id]);
    expect(drawnRowIds(secs, new Set([ROWS_FOLD_PREFIX + 'c:todo']))).toEqual([b.id]);
    expect(sectionOf(secs, b.id)).toBe(1);
    expect(sectionOf(secs, 'nope')).toBe(-1);
  });
});

describe('rowsKey', () => {
  const s = setup();
  const a = item('todo');
  const b = item('doing');
  const secs = rowSections(s, projectBoard(s, mapOf(a, b), undefined, ITEM_TYPES));
  it('moves focus up and down across sections, and stays at either end', () => {
    expect(rowsKey(secs, new Set(), a.id, 'ArrowDown', false)).toEqual({
      kind: 'focus',
      itemId: b.id,
    });
    expect(rowsKey(secs, new Set(), b.id, 'ArrowUp', false)).toEqual({
      kind: 'focus',
      itemId: a.id,
    });
    expect(rowsKey(secs, new Set(), a.id, 'ArrowUp', false)).toEqual({ kind: 'stay' });
  });
  it('moves a card a section with Shift+Left or Right, folded ones included', () => {
    const next = rowsKey(secs, new Set([ROWS_FOLD_PREFIX + 'c:doing']), a.id, 'ArrowRight', true);
    expect(next).toMatchObject({ kind: 'section', to: { status: 'doing' } });
    expect(rowsKey(secs, new Set(), a.id, 'ArrowLeft', true)).toEqual({ kind: 'stay' });
  });
  it('leaves other keys to the board, and swallows plain Left and Right', () => {
    expect(rowsKey(secs, new Set(), a.id, 'Enter', false)).toEqual({ kind: 'pass' });
    expect(rowsKey(secs, new Set(), a.id, 'ArrowUp', true)).toEqual({ kind: 'pass' });
    expect(rowsKey(secs, new Set(), a.id, 'ArrowLeft', false)).toEqual({ kind: 'stay' });
  });
});

describe('rowGrid', () => {
  it('lines up the tick, the lead fields, the title and the rest, narrowing by width', () => {
    const g = rowGrid(['priority', 'key', 'type', 'due', 'assignee'], ITEM_TYPES, true);
    expect(g.places.map((p) => [p.field, p.lead])).toEqual([
      ['priority', true],
      ['key', true],
      ['type', false],
      ['due', false],
      ['assignee', false],
    ]);
    expect(g.wide.startsWith('36px 24px 74px')).toBe(true);
    expect(g.narrow.split(' ')).toHaveLength(3);
    expect(g.meta).toEqual(['priority', 'key', 'type', 'due']);
    expect(g.disc).toBe(true);
  });
  it('has no tick track when tick circles are off', () => {
    const g = rowGrid(['due'], ITEM_TYPES, false);
    expect(g.narrow.split(' ')).toHaveLength(1);
    expect(g.disc).toBe(false);
  });
});

describe('a drop on a field section', () => {
  it('keeps the card in its column and changes the field', () => {
    const s = { ...setup(), swimlaneBy: 'assignee' as const };
    const a = item('doing');
    const p = projectBoard(s, mapOf(a, item('todo', { assignee: sam })), undefined, ITEM_TYPES);
    const lane = p.lanes.find((l) => l.label === 'Sam')!;
    const move = boardMoveFor(s, p, a, a.id, {
      status: KEEP_STATUS,
      laneKey: lane.key,
      beforeId: null,
    });
    expect(move).not.toBeNull();
    expect(move!.status ?? 'doing').toBe('doing');
    expect(JSON.stringify(move)).toContain('u1');
  });
  it('remembers where a card came from when dropped into done', () => {
    const s = setup();
    const a = item('doing');
    const p = projectBoard(s, mapOf(a), undefined, ITEM_TYPES);
    const move = boardMoveFor(s, p, a, a.id, { status: 'done', laneKey: '', beforeId: null });
    expect(move).toMatchObject({ status: 'done', set: { doneFrom: 'doing' } });
  });
});

describe('boardLook in Rows', () => {
  const place = (over: Partial<BoardPlace>): BoardPlace => ({
    phone: false,
    covering: false,
    inSlot: false,
    interactive: true,
    dragging: false,
    ...over,
  });
  it('scrolls a phone board up and down only, rows held to drag', () => {
    const look = boardLook(place({ phone: true, covering: true }), 'detailed', 'rows');
    expect(look).toMatchObject({ swipe: false, snap: false, holdToDrag: true });
    expect(look.touch).toContain('touch-pan-y');
    expect(look.cardTouch).toContain('touch-pan-y');
  });
});
