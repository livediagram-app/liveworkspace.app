import { describe, expect, it } from 'vitest';
import type { PlanBoardSetup, PlanColumn } from './board';
import { normaliseBoardSetup, projectBoard } from './board';
import {
  ROW_FIELDS_MAX,
  boardLayoutOf,
  boardShowsTicks,
  defaultRowFields,
  doneFromChange,
  drawnRowFields,
  isTicked,
  readBoardRows,
  rowFieldLabel,
  rowFieldOptions,
  rowFieldsNamed,
  rowFieldsOf,
  rowsText,
  rowsDrawnSetup,
  tickColumnOf,
  tickMove,
  typeHasRowField,
  untickMove,
} from './board-rows';
import { DONE_FROM_FIELD, isMoveSettable } from './item';
import { ITEM_TYPES, type ItemTypeDef } from './item-types';
import { item } from './test-items';
import { reshapeBoard, placeBoard, withLayout } from './board-place';
import { inversePatch } from './apply';

const col = (id: string, name: string, extra: Partial<PlanColumn> = {}): PlanColumn => ({
  id,
  status: id,
  name,
  ...extra,
});
const board = (extra: Partial<PlanBoardSetup> = {}): PlanBoardSetup => ({
  title: 'Sprint',
  columns: [col('todo', 'To Do'), col('doing', 'Doing'), col('done', 'Done', { done: true })],
  swimlaneBy: 'assignee',
  cardFields: [],
  hideWriting: false,
  ...extra,
});

const APP: ItemTypeDef = {
  ...ITEM_TYPES[0],
  id: 'work',
  label: 'Work Item',
  fields: [...ITEM_TYPES[0].fields, 'f-app', 'f-photo'],
  custom: [
    { id: 'f-app', label: 'App', kind: 'choice', options: ['liveplanner', 'livediagram'] },
    { id: 'f-photo', label: 'Photo', kind: 'image' },
  ],
};

// docs/specs/026-plan/board-layouts.md "The set-up": a custom field no type offers any more is kept and draws nothing.
describe('drawnRowFields', () => {
  it('leaves out a custom field no type offers, and one a newer liveplanner made', () => {
    const later = { id: 'f-sign', label: 'Signed', kind: 'signature' as never };
    const types: ItemTypeDef[] = [
      { ...APP, fields: [...APP.fields, 'f-sign'], custom: [...APP.custom!, later] },
    ];
    const setup = board({ rows: { fields: ['key', 'f-gone', 'f-app', 'f-sign'] } });
    expect(drawnRowFields(setup, types)).toEqual(['key', 'f-app']);
    expect(rowFieldsOf(setup, types)).toHaveLength(4);
    expect(rowFieldOptions(types).map((o) => o.id)).not.toContain('f-sign');
  });
});

// docs/specs/026-plan/board-layouts.md "What a row shows": a field the card's type does not have leaves its place empty.
describe('typeHasRowField', () => {
  it('holds Number, Type, Status and Repeats on every card, and the rest only where the type lists them', () => {
    const bare = { fields: ['title'] };
    for (const f of ['key', 'type', 'status', 'repeat'])
      expect(typeHasRowField(bare, f)).toBe(true);
    for (const f of ['priority', 'assignee', 'due', 'f-app'])
      expect(typeHasRowField(bare, f)).toBe(false);
    expect(typeHasRowField({ fields: ['due', 'f-app'] }, 'due')).toBe(true);
    expect(typeHasRowField({ fields: ['due', 'f-app'] }, 'f-app')).toBe(true);
  });
});

// docs/specs/026-plan/board-layouts.md "The set-up".
describe('reading the layout', () => {
  it('reads Rows, and anything else (none, columns, an unknown layout) as Columns', () => {
    expect(normaliseBoardSetup({ ...board(), layout: 'rows' })?.layout).toBe('rows');
    for (const layout of [undefined, 'columns', 'agenda', 3, null]) {
      const setup = normaliseBoardSetup({ ...board(), layout })!;
      expect(setup.layout).toBeUndefined();
      expect(boardLayoutOf(setup)).toBe('columns');
    }
  });

  // AC 12: an older editor reads only the set-up it knows. Rows' settings ride along untouched by Columns.
  it('keeps Rows’ settings on a Columns board, and an older board reads as it always did', () => {
    const stored = { ...board(), rows: { fields: ['key', 'due'], ticks: false } };
    const setup = normaliseBoardSetup(stored)!;
    expect(setup.layout).toBeUndefined();
    expect(setup.rows).toEqual({ fields: ['key', 'due'], ticks: false });
    expect(normaliseBoardSetup(board())).not.toHaveProperty('rows');
  });

  it('normalises Rows’ settings', () => {
    expect(readBoardRows(null)).toBeUndefined();
    expect(readBoardRows({})).toBeUndefined();
    expect(readBoardRows({ sectionBy: 'assignee' })).toEqual({ sectionBy: 'assignee' });
    expect(readBoardRows({ sectionBy: 'none' })).toBeUndefined();
    expect(readBoardRows({ sectionBy: 'nope' })).toBeUndefined();
    // Status sections only on an All Cards board, as its swimlanes.
    expect(readBoardRows({ sectionBy: 'status' })).toBeUndefined();
    expect(readBoardRows({ sectionBy: 'status' }, true)).toEqual({ sectionBy: 'status' });
    expect(readBoardRows({ sectionBy: 'field', sectionField: 'f-app' })).toEqual({
      sectionBy: 'field',
      sectionField: 'f-app',
    });
    expect(readBoardRows({ sectionBy: 'field' })).toBeUndefined();
    expect(readBoardRows({ sectionBy: 'field', sectionField: 'title' })).toBeUndefined();
    expect(readBoardRows({ sectionBy: 'parent' })).toEqual({
      sectionBy: 'field',
      sectionField: 'parent',
    });
    expect(readBoardRows({ fields: ['key', 'key', 'nope', 'f-app', 7] })).toEqual({
      fields: ['key', 'f-app'],
    });
    const many = Array.from({ length: 12 }, (_, i) => `f-x${i}`);
    expect(readBoardRows({ fields: many })?.fields).toHaveLength(ROW_FIELDS_MAX);
    expect(readBoardRows({ fields: [] })).toEqual({ fields: [] });
    expect(readBoardRows({ ticks: true })).toBeUndefined();
    expect(readBoardRows({ ticks: false, tickColumnId: 'done' })).toEqual({
      ticks: false,
      tickColumnId: 'done',
    });
    expect(readBoardRows({ tickColumnId: '' })).toBeUndefined();
    expect(readBoardRows({ tickColumnId: 'x'.repeat(41) })).toBeUndefined();
  });

  it('sets and clears the layout without touching the rest of the set-up', () => {
    const rows = withLayout(board({ rows: { ticks: false } }), 'rows');
    expect(rows.layout).toBe('rows');
    const back = withLayout(rows, 'columns');
    expect(back).toEqual(board({ rows: { ticks: false } }));
  });
});

describe('row fields', () => {
  it('starts with priority, number, the first choice field, type, due and assignee where offered', () => {
    expect(defaultRowFields([APP])).toEqual(['priority', 'key', 'f-app', 'due', 'assignee']);
    expect(defaultRowFields([APP, ITEM_TYPES[1]])).toContain('type');
    expect(rowFieldsOf(board(), [APP])).toEqual(defaultRowFields([APP]));
    expect(rowFieldsOf(board({ rows: { fields: ['key'] } }), [APP])).toEqual(['key']);
  });

  it('offers the built-ins the types have and their drawable custom fields', () => {
    const ids = rowFieldOptions([APP]).map((o) => o.id);
    expect(ids).toContain('key');
    expect(ids).toContain('repeat');
    expect(ids).toContain('f-app');
    // A picture is drawn, never a row's text.
    expect(ids).not.toContain('f-photo');
    // Type only on a board of several types.
    expect(ids).not.toContain('type');
    expect(rowFieldLabel('key', [APP])).toBe('Number');
    expect(rowFieldLabel('f-app', [APP])).toBe('App');
    expect(rowFieldLabel('f-gone', [APP])).toBe('A removed field');
  });

  it('names row fields for the agents, by name or id, refusing what is not one', () => {
    expect(rowFieldsNamed(['Number', 'app', 'Due Date', '#', 'due', 'Repeats'], [APP])).toEqual({
      ok: true,
      fields: ['key', 'f-app', 'due', 'repeat'],
    });
    // Type is a field the agent may name even on a board of one type.
    expect(rowFieldsNamed(['Type'], [APP])).toEqual({ ok: true, fields: ['type'] });
    const nope = rowFieldsNamed(['Photo'], [APP]);
    expect(!nope.ok && nope.message).toContain('Row fields: Number');
    const many = rowFieldsNamed(
      [
        'Number',
        'Priority',
        'Type',
        'Assignee',
        'Status',
        'Start Date',
        'Due Date',
        'Estimate',
        'Labels',
      ],
      [APP],
    );
    expect(!many.ok && many.message).toContain('at most 8');
  });
});

describe('rows as the agents read them', () => {
  it('names every part, defaults included', () => {
    expect(rowsText(board(), [APP])).toEqual({
      sections: 'column',
      rowFields: ['Priority', 'Number', 'App', 'Due Date', 'Assignee'],
      tickCircles: true,
      tickColumn: 'Done',
    });
    expect(
      rowsText(board({ rows: { sectionBy: 'field', sectionField: 'f-app' } }), [APP]).sections,
    ).toBe('App');
    expect(
      rowsText(board({ rows: { sectionBy: 'field', sectionField: 'f-gone' } }), [APP]).sections,
    ).toBe('A removed field');
    const none = rowsText(board({ columns: [col('a', 'A')], rows: { sectionBy: 'priority' } }), [
      APP,
    ]);
    expect(none).toMatchObject({ sections: 'priority', tickCircles: false, tickColumn: null });
  });
});

describe('sections', () => {
  it('projects a Rows board by its sections, never its swimlanes', () => {
    const rows = board({ layout: 'rows' });
    expect(rowsDrawnSetup(rows).swimlaneBy).toBe('none');
    const byApp = board({ layout: 'rows', rows: { sectionBy: 'field', sectionField: 'f-app' } });
    expect(rowsDrawnSetup(byApp)).toMatchObject({ swimlaneBy: 'field', swimlaneField: 'f-app' });
    const byPerson = board({ layout: 'rows', rows: { sectionBy: 'priority' } });
    expect(rowsDrawnSetup(byPerson).swimlaneBy).toBe('priority');
    // A Columns board is drawn as it is.
    const columns = board();
    expect(rowsDrawnSetup(columns)).toBe(columns);
    const projection = projectBoard(
      rowsDrawnSetup(byApp),
      new Map([['a', item({ title: 'A', status: 'todo', 'f-app': 'liveplanner' }, { id: 'a' })]]),
      undefined,
      [APP],
    );
    expect(projection.lanes.map((l) => l.label)).toContain('liveplanner');
  });
});

// docs/specs/026-plan/board-layouts.md "The tick circle".
describe('ticking', () => {
  const twoDone = board({
    columns: [
      col('todo', 'To Do'),
      col('doing', 'Doing'),
      col('done', 'Done', { done: true }),
      col('wont', "Won't Do", { done: true }),
    ],
  });

  it('shows ticks on a board with a done column, unless turned off, never on Archive or All Cards', () => {
    expect(boardShowsTicks(board())).toBe(true);
    expect(boardShowsTicks(board({ rows: { ticks: false } }))).toBe(false);
    expect(boardShowsTicks(board({ columns: [col('a', 'A'), col('b', 'B')] }))).toBe(false);
    expect(boardShowsTicks(board({ archive: true }))).toBe(false);
    expect(boardShowsTicks(board({ allCards: true }))).toBe(false);
  });

  it('moves to the chosen done column, else the first', () => {
    expect(tickColumnOf(twoDone)?.id).toBe('done');
    expect(tickColumnOf({ ...twoDone, rows: { tickColumnId: 'wont' } })?.id).toBe('wont');
    // A tick column that is no longer done reads as the first done column.
    expect(tickColumnOf({ ...twoDone, rows: { tickColumnId: 'doing' } })?.id).toBe('done');
  });

  it('ticks a card to the done column remembering where it came from, and unticks it back', () => {
    const card = item({ title: 'Book eye tests', status: 'doing' });
    expect(isTicked(twoDone, card)).toBe(false);
    const tick = tickMove(twoDone, card)!;
    expect(tick).toEqual({ status: 'done', before: null, set: { [DONE_FROM_FIELD]: 'doing' } });
    expect(untickMove(twoDone, card)).toBeNull();
    const ticked = item({ title: 'Book eye tests', status: 'done', [DONE_FROM_FIELD]: 'doing' });
    expect(isTicked(twoDone, ticked)).toBe(true);
    expect(tickMove(twoDone, ticked)).toBeNull();
    expect(untickMove(twoDone, ticked)).toEqual({
      status: 'doing',
      before: null,
      clear: [DONE_FROM_FIELD],
    });
    // Every part of the move is one a move may carry, so it is a real move (and its undo puts it all back).
    for (const k of [...Object.keys(tick.set ?? {}), DONE_FROM_FIELD])
      expect(isMoveSettable(k)).toBe(true);
    expect(inversePatch(card, { set: { status: 'done', ...tick.set } }).clear).toContain(
      DONE_FROM_FIELD,
    );
  });

  it('unticks to the first open column when where it came from is unknown, gone or done', () => {
    for (const from of [undefined, 'gone', 'wont']) {
      const ticked = item({
        title: 'T',
        status: 'done',
        ...(from ? { [DONE_FROM_FIELD]: from } : {}),
      });
      expect(untickMove(twoDone, ticked)?.status).toBe('todo');
    }
    const allDone = board({ columns: [col('done', 'Done', { done: true })] });
    expect(untickMove(allDone, item({ title: 'T', status: 'done' }))).toBeNull();
    // A card with no status ticks without remembering one.
    expect(tickMove(twoDone, item({ title: 'T' }))).toEqual({ status: 'done', before: null });
    expect(
      tickMove(board({ columns: [col('a', 'A')] }), item({ title: 'T', status: 'a' })),
    ).toBeNull();
  });

  it('remembers where a card dragged into a done column came from, and forgets it dragged out', () => {
    const doing = item({ title: 'T', status: 'doing' });
    expect(doneFromChange(twoDone, doing, 'done')).toEqual({ set: { [DONE_FROM_FIELD]: 'doing' } });
    expect(doneFromChange(twoDone, doing, 'todo')).toEqual({});
    expect(doneFromChange(twoDone, doing, 'doing')).toEqual({});
    expect(doneFromChange(twoDone, undefined, 'done')).toEqual({});
    expect(doneFromChange(twoDone, doing, undefined)).toEqual({});
    const done = item({ title: 'T', status: 'done', [DONE_FROM_FIELD]: 'doing' });
    expect(doneFromChange(twoDone, done, 'todo')).toEqual({ clear: [DONE_FROM_FIELD] });
    // From one done column to another: it still came from Doing.
    expect(doneFromChange(twoDone, done, 'wont')).toEqual({});
    expect(doneFromChange(twoDone, item({ title: 'T', status: 'done' }), 'todo')).toEqual({});
  });
});

// docs/specs/026-plan/plan-agents.md "Changing a board".
describe('agents set the layout', () => {
  it('places a board in Rows', () => {
    const placed = placeBoard({ preset: 'todo', layout: 'rows' }, [], [], 'b1');
    expect(placed.ok && placed.board.planBoard.layout).toBe('rows');
    const columns = placeBoard({ preset: 'todo', layout: 'columns' }, [], [], 'b2');
    expect(columns.ok && columns.board.planBoard.layout).toBeUndefined();
  });

  it('changes the layout and Rows’ settings, keeping them while Columns', () => {
    const start = board();
    const rows = reshapeBoard(
      start,
      {
        layout: 'rows',
        rows: {
          sections: { by: 'field', field: 'f-app' },
          fields: ['key', 'due'],
          ticks: false,
          tickColumn: 'done',
        },
      },
      [],
    );
    expect(rows.ok && rows.setup).toMatchObject({
      layout: 'rows',
      rows: {
        sectionBy: 'field',
        sectionField: 'f-app',
        fields: ['key', 'due'],
        ticks: false,
        tickColumnId: 'done',
      },
    });
    if (!rows.ok) return;
    const columns = reshapeBoard(rows.setup, { layout: 'columns' }, []);
    expect(columns.ok && columns.setup.layout).toBeUndefined();
    expect(columns.ok && columns.setup.rows?.fields).toEqual(['key', 'due']);
    // Back by column, ticks on again: the parts go.
    const plain = reshapeBoard(rows.setup, { rows: { sections: { by: 'none' }, ticks: true } }, []);
    expect(plain.ok && plain.setup.rows).toEqual({ fields: ['key', 'due'], tickColumnId: 'done' });
  });

  it('refuses sections by status off All Cards, a field section with no field and a tick column not done', () => {
    const status = reshapeBoard(board(), { rows: { sections: { by: 'status' } } }, []);
    expect(status.ok).toBe(false);
    const allCards = reshapeBoard(
      board({ allCards: true }),
      { rows: { sections: { by: 'status' } } },
      [],
    );
    expect(allCards.ok && allCards.setup.rows?.sectionBy).toBe('status');
    expect(reshapeBoard(board(), { rows: { sections: { by: 'field' } } }, []).ok).toBe(false);
    const notDone = reshapeBoard(board(), { rows: { tickColumn: 'Doing' } }, []);
    expect(!notDone.ok && notDone.message).toContain('Done columns: Done');
    const none = reshapeBoard(
      board({ columns: [col('a', 'A')] }),
      { rows: { tickColumn: 'A' } },
      [],
    );
    expect(!none.ok && none.message).toContain('no done column');
    // Every part cleared leaves no settings.
    const cleared = reshapeBoard(board({ rows: { ticks: false } }), { rows: { ticks: true } }, []);
    expect(cleared.ok && cleared.setup).not.toHaveProperty('rows');
  });
});
