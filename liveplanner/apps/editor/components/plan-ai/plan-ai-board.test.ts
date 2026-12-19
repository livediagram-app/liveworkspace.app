import { describe, expect, it, vi } from 'vitest';
import { applyBoardChanges, type BoardActions } from './plan-ai-board';
import { ITEMS, SETUP, TYPES, card } from './plan-ai-fixtures';
import { readBoard } from './plan-ai-read';

// Plan AI on a board (docs/specs/026-plan/plan-ai.md "On a board").

function actions(over: Partial<BoardActions> = {}) {
  return {
    addItems: vi.fn(async () => true),
    moveItems: vi.fn(),
    patchItems: vi.fn(),
    trashItems: vi.fn((ids: readonly string[]) => ids.length),
    ...over,
  } satisfies BoardActions;
}

const run = (changes: Record<string, unknown>[], a = actions()) =>
  applyBoardChanges({
    setup: SETUP,
    items: ITEMS,
    types: TYPES,
    changes: changes as never,
    actions: a,
  });

describe('applyBoardChanges', () => {
  it('adds, changes, moves and trashes, each kind as one write and one undo step', async () => {
    const a = actions();
    const out = await run(
      [
        { op: 'add', title: 'Plan launch', status: 'Done', fields: { Size: 5 } },
        { op: 'add', type: 'Bug', fields: { title: 'Crash', Severity: 'High' } },
        { op: 'set', item: '#1', fields: { Priority: 'high' }, clear: ['Size'] },
        { op: 'move', item: '#1 Write brief', status: 'done' },
        { op: 'delete', item: '#2 Ship it' },
      ],
      a,
    );
    expect(out.lines.filter((l) => !l.ok)).toEqual([]);
    expect(out.lines.map((l) => l.text)).toEqual([
      'Added “Plan launch”',
      'Added “Crash”',
      expect.stringMatching(/^Changed .*Write brief$/),
      expect.stringMatching(/^Moved .*Write brief to Done$/),
      expect.stringMatching(/^Put .*Ship it in the Trash$/),
    ]);
    expect(out.steps).toBe(4);
    expect(a.addItems).toHaveBeenCalledWith([
      { type: 'task', fields: { 'f-size': 5, title: 'Plan launch' }, place: { status: 'done' } },
      {
        type: 'bug',
        fields: { title: 'Crash', 'f-sev': 'High' },
        place: { status: 'todo' },
      },
    ]);
    expect(a.moveItems).toHaveBeenCalledWith([{ id: 'i1', move: { status: 'done' } }]);
    expect(a.patchItems).toHaveBeenCalledWith([
      { id: 'i1', patch: { set: { priority: 'high' }, clear: ['f-size'] } },
    ]);
    expect(a.trashItems).toHaveBeenCalledWith(['i2']);
  });

  it('stops at the first change it cannot make and says why, making the ones before it', async () => {
    const a = actions();
    const out = await run(
      [
        { op: 'move', item: '#1', status: 'Done' },
        { op: 'move', item: '#1', status: 'Nowhere' },
        { op: 'delete', item: '#2' },
      ],
      a,
    );
    expect(out.lines.map((l) => l.ok)).toEqual([true, false]);
    expect(a.moveItems).toHaveBeenCalledTimes(1);
    expect(a.trashItems).not.toHaveBeenCalled();
    expect(out.steps).toBe(1);
  });

  it('refuses a card its type requires a field for, a trashed card, and an op a board does not take', async () => {
    expect((await run([{ op: 'add', type: 'Bug', title: 'Crash' }])).lines[0]).toMatchObject({
      ok: false,
      text: expect.stringContaining('Severity'),
    });
    expect((await run([{ op: 'move', item: '#3', status: 'Done' }])).lines[0]!.ok).toBe(false);
    expect((await run([{ op: 'resize_slot' }])).lines[0]).toEqual({
      ok: false,
      text: 'A board can’t take “resize_slot”.',
    });
    expect((await run([{ op: 'add', type: 'Epic' }])).lines[0]!.ok).toBe(false);
    expect((await run([{ op: 'set', item: '#1', fields: { Size: 'big' } }])).lines[0]!.ok).toBe(
      false,
    );
  });

  it('says so when the new cards could not be made, and counts no step for them', async () => {
    const out = await run(
      [{ op: 'add', title: 'X' }],
      actions({ addItems: vi.fn(async () => false) }),
    );
    expect(out.steps).toBe(0);
    expect(out.lines[1]).toEqual({ ok: false, text: 'The new cards couldn’t be made.' });
  });

  it('makes nothing where the board offers no write (a Viewer), and refuses a board with no types', async () => {
    const out = await run([{ op: 'move', item: '#1', status: 'Done' }], {
      trashItems: () => 0,
    } as BoardActions as ReturnType<typeof actions>);
    expect(out.steps).toBe(0);
    const none = await applyBoardChanges({
      setup: { ...SETUP, columns: [] },
      items: ITEMS,
      types: [],
      changes: [{ op: 'add', title: 'X' }],
      actions: actions(),
    });
    expect(none.lines[0]!.text).toContain('no card type');
  });
});

// plan-ai.md "On a board": an All Cards or Archive board's one column names no state, so it is never written to a card.
describe('applyBoardChanges on an All Cards or Archive board', () => {
  const allCards = {
    ...SETUP,
    title: 'All Cards',
    columns: [{ id: 'all', status: 'all', name: 'All Cards' }],
    swimlaneBy: 'status' as const,
    allCards: true,
  };
  const archive = {
    ...SETUP,
    title: 'Archive',
    columns: [{ id: 'archived', status: 'archived', name: 'Archived' }],
    archive: true,
  };
  const statusNames = new Map([
    ['todo', 'To Do'],
    ['done', 'Done'],
  ]);
  const on = (setup: typeof SETUP, changes: Record<string, unknown>[], a = actions()) =>
    applyBoardChanges({
      setup,
      items: ITEMS,
      types: TYPES,
      statusNames,
      changes: changes as never,
      actions: a,
    });

  it('moves and adds by the plan’s states on an All Cards board, never its column’s own', async () => {
    const a = actions();
    const out = await on(
      allCards,
      [
        { op: 'move', item: '#1', status: 'Done' },
        { op: 'add', title: 'Loose' },
      ],
      a,
    );
    expect(out.lines.filter((l) => !l.ok)).toEqual([]);
    expect(a.moveItems).toHaveBeenCalledWith([{ id: 'i1', move: { status: 'done' } }]);
    expect(a.addItems).toHaveBeenCalledWith([
      expect.objectContaining({ fields: { title: 'Loose' }, place: { status: 'todo' } }),
    ]);
    const named = await on(allCards, [{ op: 'move', item: '#1', status: 'All Cards' }]);
    expect(named.lines[0]!.ok).toBe(false);
  });

  it('refuses an add or a move on an Archive board', async () => {
    const a = actions();
    for (const change of [
      { op: 'add', title: 'Nope' },
      { op: 'move', item: '#1', status: 'Archived' },
    ]) {
      const out = await on(archive, [change], a);
      expect(out.lines[0]).toMatchObject({
        ok: false,
        text: 'An Archive board takes no new or moved cards: archive a card from its menu.',
      });
    }
    expect(a.addItems).not.toHaveBeenCalled();
    expect(a.moveItems).not.toHaveBeenCalled();
  });
});

// Work Tracker 1891: "assign the unassigned To Do cards" missed one. Every card the read marks Unassigned in the column
// is listed, and a change for each is made, in one write.
describe('a bulk ask over every card in a column', () => {
  it('reaches every unassigned card in To Do, and only those', async () => {
    const SAM = { id: 'p-sam', name: 'Sam Lee', color: '#2563eb' };
    const items = new Map(
      [
        ...Array.from({ length: 15 }, (_, i) =>
          card(`u${i}`, i + 1, { title: `Open ${i}`, status: 'todo' }),
        ),
        card('s', 16, { title: 'Taken', status: 'todo', assignee: SAM }),
        card('d', 17, { title: 'Finished', status: 'done' }),
      ].map((i) => [i.id, i]),
    );
    const read = readBoard({ setup: SETUP, items, types: TYPES });
    const todo = read.slice(read.indexOf('Column "To Do"'), read.indexOf('Column "Done"'));
    // What a model answers by reading the marks: one set per Unassigned card in the column.
    const changes = todo
      .split('\n')
      .filter((l) => l.endsWith('| Unassigned'))
      .map((l) => ({ op: 'set', item: /^- (\S+)/.exec(l)![1], fields: { Assignee: 'Sam Lee' } }));
    expect(changes).toHaveLength(15);
    const patchItems = vi.fn();
    const a = actions({ patchItems });
    const out = await applyBoardChanges({
      setup: SETUP,
      items,
      types: TYPES,
      changes,
      actions: a,
    });
    expect(out.lines.filter((l) => !l.ok)).toEqual([]);
    expect(patchItems).toHaveBeenCalledTimes(1);
    const patched = (patchItems.mock.calls[0]![0] as { id: string }[]).map((p) => p.id);
    expect(patched.sort()).toEqual(Array.from({ length: 15 }, (_, i) => `u${i}`).sort());
  });
});
