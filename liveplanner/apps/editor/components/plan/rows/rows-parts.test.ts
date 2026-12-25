import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, presetSetup, projectBoard, type Item } from '@liveplanner/items';
import { boardLook, type BoardPlace } from '../phone-board';
import { KEEP_STATUS, boardMoveFor, groupDropMoves } from '../plan-board-moves';
import { rowGrid } from './row-grid';
import { rowAfterTrash, rowsKey } from './rows-keys';
import { ROWS_FOLD_PREFIX, drawnRows, rowSections, sectionOf } from './rows-sections';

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
    const ids = (folded: Set<string>) => drawnRows(secs, folded).map((r) => r.itemId);
    expect(ids(new Set())).toEqual([a.id, b.id]);
    expect(ids(new Set([ROWS_FOLD_PREFIX + 'c:todo']))).toEqual([b.id]);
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
      laneKey: '',
    });
    expect(rowsKey(secs, new Set(), b.id, 'ArrowUp', false)).toEqual({
      kind: 'focus',
      itemId: a.id,
      laneKey: '',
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

describe('rowAfterTrash', () => {
  const s = setup();
  const [a, b, c] = [item('todo'), item('todo'), item('done')];
  const secs = rowSections(s, projectBoard(s, mapOf(a, b, c), undefined, ITEM_TYPES));
  it('takes the next row of the section, else the one before, else the nearest drawn', () => {
    expect(rowAfterTrash(secs, new Set(), a.id)).toBe(b.id);
    expect(rowAfterTrash(secs, new Set(), b.id)).toBe(a.id);
    expect(rowAfterTrash(secs, new Set(), c.id)).toBe(b.id);
  });
  it('never names a row of a folded section', () => {
    expect(rowAfterTrash(secs, new Set([ROWS_FOLD_PREFIX + 'c:todo']), c.id)).toBeNull();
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

// board-layouts.md "Moving rows": a field section's rows are every column's, one after another, so a card let go among
// another column's rows lands beside the nearest of its own column's below that place.
describe('a drop among another column’s rows of a field section', () => {
  const s = { ...setup(), swimlaneBy: 'assignee' as const };
  const todo = item('todo', { assignee: sam });
  const d1 = item('doing', { assignee: sam });
  const d2 = item('doing', { assignee: sam });
  const loose = item('doing');
  const cards = mapOf(todo, d1, d2, loose);
  const p = projectBoard(s, cards, undefined, ITEM_TYPES);
  const laneKey = p.lanes.find((l) => l.label === 'Sam')!.key;
  const at = (beforeId: string | null) => ({ status: KEEP_STATUS, laneKey, beforeId });

  it('lands above its own column’s rows when let go above them all', () => {
    expect(boardMoveFor(s, p, loose, loose.id, at(todo.id))).toMatchObject({ before: d1.id });
    expect(boardMoveFor(s, p, d2, d2.id, at(todo.id))).toMatchObject({ before: d1.id });
    expect(boardMoveFor(s, p, todo, todo.id, at(d2.id))).toBeNull();
  });

  it('keeps a group’s place, each beside its own column’s rows', () => {
    const { moves } = groupDropMoves(s, p, cards, [loose.id, todo.id], at(d2.id), () => false);
    expect(moves.map((m) => [m.id, m.move.status, m.move.before])).toEqual([
      [loose.id, 'doing', d2.id],
      [todo.id, 'todo', null],
    ]);
  });
});

// item-types.md "Holds Several": a drop swaps the value of the section it was picked up in, a group's too.
describe('a group picked up in a card’s second section', () => {
  it('swaps that section’s value and keeps the first', () => {
    const ana = { id: 'u2', name: 'Ana', color: '#0ea5e9' };
    const bo = { id: 'u3', name: 'Bo', color: '#0ea5e9' };
    const task = ITEM_TYPES.find((t) => t.id === 'task')!;
    const job = {
      ...task,
      fields: [...task.fields, 'f-who'],
      custom: [{ id: 'f-who', label: 'Who', kind: 'person' as const, multiple: true }],
    };
    const s = { ...setup(), swimlaneBy: 'field' as const, swimlaneField: 'f-who' };
    const both = item('todo', { 'f-who': [ana, bo] });
    const cards = mapOf(both, item('todo', { 'f-who': [sam] }));
    const p = projectBoard(s, cards, undefined, [job]);
    const key = (name: string) => p.lanes.find((l) => l.label === name)!.key;
    const slot = { status: KEEP_STATUS, laneKey: key('Sam'), beforeId: null };
    const { moves } = groupDropMoves(s, p, cards, [both.id], slot, () => false, key('Bo'));
    expect(moves[0]!.move.set).toEqual({ 'f-who': [ana, sam] });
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
  it('keeps its scroll to itself only while it covers the canvas, so a slot still scrolls the Dashboard', () => {
    const slot = boardLook(place({ inSlot: true, simple: true }), 'detailed', 'rows');
    expect(slot.overscroll).toBe('');
    expect(boardLook(place({ covering: true }), 'detailed', 'rows').overscroll).toContain(
      'contain',
    );
  });
});
