// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import {
  createFlowchartStart,
  createImage,
  createShape,
  createSticky,
  createTable,
  createText,
  flowchartConnectors,
  type Element,
} from '@livediagram/document';
import { resetMindHandoff } from '@/lib/mind-handoff';
import { setInsertionSlot } from '@/lib/insertion-preview';
import { STEP_HELD_NOTICE } from './useEditorHistory';
import { MY_KEY, openSharedTab, tabOf } from './two-person-tab-test-support';

// A Participant takes back what it just added, and only that (docs/specs/013-workspace/share-roles.md "Undo"), on a
// tab an Editor is changing too. Every way a Participant can add something is here, for a Participant and an Editor.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

type Session = ReturnType<typeof openSharedTab>;

afterEach(() => {
  cleanup();
  resetMindHandoff();
  setInsertionSlot(null);
});

const start = { ...createFlowchartStart(0, 0), id: 'start', flowchartId: 'chart' };
const root = { ...createShape('mind-node', 0, 0), id: 'root', label: 'Root' } as Element;
const theirs = { ...createSticky(400, 0), id: 'theirs', label: 'Theirs' };

// A chart an Editor drew, with two branches under its start, so a third moves the other two.
function editorsChart(): Element[] {
  const session = openSharedTab('edit', tabOf([start]));
  session.run(() => session.editor().flowchart.growFlowchartStep('start', 'next'));
  session.run(() => session.editor().flowchart.growFlowchartStep('start', 'next'));
  const drawn = session.elements();
  cleanup();
  return drawn;
}

const ids = (elements: readonly Element[]) => elements.map((el) => el.id);
const byId = (elements: readonly Element[], id: string) => elements.find((el) => el.id === id)!;
const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

const adds: {
  way: string;
  tab: () => Element[];
  add: (s: Session) => void;
  count: number;
}[] = [
  {
    way: 'a flowchart step from Tab or a ghost',
    tab: editorsChart,
    add: (s) => s.editor().flowchart.growFlowchartStep('start', 'next'),
    count: 2,
  },
  {
    way: 'a parallel flowchart step',
    tab: editorsChart,
    add: (s) => {
      const first = s.elements().find((el) => el.type === 'shape' && el.id !== 'start')!;
      s.editor().flowchart.growFlowchartStep(first.id, 'parallel');
    },
    count: 2,
  },
  {
    way: "a flowchart ghost's typed step",
    tab: editorsChart,
    add: (s) =>
      s.editor().flowchart.growFlowchartStep('start', 'next', 'decision', { exit: 'Yes' }),
    count: 2,
  },
  {
    way: 'a mind node',
    tab: () => [root],
    add: (s) => s.editor().mind.growMindNode('root', 'child'),
    count: 2,
  },
  {
    way: 'a sticky dragged from the palette',
    tab: () => [theirs],
    add: (s) => s.editor().creation.dropPaletteItem('sticky', 100, 100),
    count: 1,
  },
  {
    way: "an event-storming board's next note",
    tab: () => [{ ...createSticky(0, 0), id: 'event', esKind: 'domain-event' }],
    add: (s) => s.editor().notes.addNextNote('event', 'after'),
    count: 1,
  },
  {
    way: 'a text from a double-click on the canvas',
    tab: () => [theirs],
    add: (s) => s.editor().creation.handleCanvasDoubleClick(100, 100),
    count: 1,
  },
  {
    way: 'a sticky pressed onto the canvas',
    tab: () => [theirs],
    add: (s) => s.editor().editing.commit((els) => [...els, createSticky(0, 0)]),
    count: 1,
  },
  {
    way: 'a text pressed onto the canvas',
    tab: () => [theirs],
    add: (s) => s.editor().editing.commit((els) => [...els, createText(0, 0)]),
    count: 1,
  },
  {
    way: 'an image from the picker',
    tab: () => [theirs],
    add: (s) =>
      s.editor().editing.commit((els) => [...els, { ...createImage(0, 0), imageId: 'pic' }]),
    count: 1,
  },
];

describe.each(['participate', 'edit'] as const)('undo of an add, at %s', (level) => {
  it.each(adds)('takes back $way in one step, and redo brings it back', ({ tab, add, count }) => {
    const before = tab();
    const s = openSharedTab(level, tabOf(before));
    s.run(() => add(s));
    s.save();
    const added = s.elements();
    expect(added).toHaveLength(before.length + count);
    expect(json(s.stored())).toEqual(json(added));

    s.undo();
    expect(json(s.elements())).toEqual(json(before));
    s.save();
    expect(json(s.stored())).toEqual(json(before));
    expect(s.editor().layers.view.canUndo).toBe(false);

    s.redo();
    s.save();
    expect(json(s.elements())).toEqual(json(added));
    expect(json(s.stored())).toEqual(json(added));
    expect(s.refused).toEqual([]);
    expect(s.notify).not.toHaveBeenCalled();
  });

  it.each(adds)('undoes $way before it was saved, too', ({ tab, add, count }) => {
    const before = tab();
    const s = openSharedTab(level, tabOf(before));
    s.run(() => add(s));
    expect(s.elements()).toHaveLength(before.length + count);
    s.undo();
    s.save();
    expect(json(s.elements())).toEqual(json(before));
    expect(json(s.stored())).toEqual(json(before));
  });

  it.each(adds)("keeps someone else's change made after $way", ({ tab, add }) => {
    const before = tab();
    const s = openSharedTab(level, tabOf(before));
    s.run(() => add(s));
    s.save();
    // An Editor renames what was there and adds a note of their own.
    const target = before[0]!.id;
    const note = { ...createSticky(900, 900), id: 'note', label: 'Added meanwhile' };
    s.peer((els) => [
      ...els.map((el) => (el.id === target ? { ...el, label: 'Renamed' } : el)),
      note,
    ]);
    s.undo();
    s.save();
    expect(ids(s.elements()).toSorted()).toEqual([...ids(before), 'note'].toSorted());
    expect(byId(s.elements(), target)).toMatchObject({ label: 'Renamed' });
    expect(byId(s.stored(), target)).toMatchObject({ label: 'Renamed' });
    expect(json(s.elements())).toEqual(json(s.stored()));
    s.redo();
    s.save();
    expect(s.elements()).toHaveLength(s.stored().length);
    expect(byId(s.stored(), target)).toMatchObject({ label: 'Renamed' });
    expect(ids(s.stored())).toContain('note');
    expect(s.refused).toEqual([]);
  });
});

describe("a Participant's undo on a tab someone else is changing", () => {
  const grow = (s: Session) => s.run(() => s.editor().flowchart.growFlowchartStep('start', 'next'));

  it('stamps what it adds as its own, and an Editor stamps nothing', () => {
    const mine = openSharedTab('participate', tabOf([start]));
    grow(mine);
    expect(mine.elements().slice(1)).toEqual([
      expect.objectContaining({ addedBy: MY_KEY }),
      expect.objectContaining({ addedBy: MY_KEY }),
    ]);
    const editor = openSharedTab('edit', tabOf([start]));
    grow(editor);
    expect(editor.elements().some((el) => 'addedBy' in el)).toBe(false);
  });

  it('puts back the steps its growth moved, but not one someone else has moved since', () => {
    const before = editorsChart();
    const s = openSharedTab('participate', tabOf(before));
    grow(s);
    s.save();
    const moved = before.filter((el) => {
      const now = byId(s.elements(), el.id);
      return el.type === 'shape' && now.type === 'shape' && now.x !== el.x;
    });
    expect(moved.length).toBeGreaterThan(1);
    const [theirsNow, left] = moved as [Element, Element];
    s.peer((els) =>
      els.map((el) => (el.id === theirsNow.id ? ({ ...el, x: 5000 } as Element) : el)),
    );
    s.undo();
    s.save();
    expect(byId(s.stored(), theirsNow.id)).toMatchObject({ x: 5000 });
    expect(byId(s.stored(), left.id)).toMatchObject({ x: (left as { x: number }).x });
    expect(ids(s.stored())).toEqual(ids(before));
    expect(s.refused).toEqual([]);
  });

  it('is held back, and kept for later, while someone else is connected to the step', () => {
    const s = openSharedTab('participate', tabOf([start]));
    grow(s);
    s.save();
    const step = s.elements().find((el) => el.type === 'shape' && el.id !== 'start')!;
    const connector = flowchartConnectors(s.stored(), 'chart')[0]!;
    const next = { ...step, id: 'next', y: 900, addedBy: undefined } as Element;
    const line = {
      ...connector,
      id: 'line',
      addedBy: undefined,
      from: { kind: 'pinned', elementId: step.id, anchor: 's' },
      to: { kind: 'pinned', elementId: 'next', anchor: 'n' },
    } as Element;
    s.peer((els) => [...els, next, line]);
    const shown = s.elements();
    s.undo();
    expect(s.elements()).toBe(shown);
    expect(s.notify).toHaveBeenCalledWith(STEP_HELD_NOTICE);
    expect(s.editor().layers.view.canUndo).toBe(true);
    // They take their branch away: the same Undo works.
    s.peer((els) => els.filter((el) => el.id !== 'next' && el.id !== 'line'));
    s.undo();
    s.save();
    expect(ids(s.stored())).toEqual(['start']);
  });

  it("takes back a Participant's own cell of a table an Editor typed in since", () => {
    const table = { ...createTable(0, 0), id: 'table', cells: [['', '']] } as Element;
    const cells = (els: readonly Element[], next?: string[][]) =>
      next
        ? els.map((el) => (el.id === 'table' ? ({ ...el, cells: next } as Element) : el))
        : (byId(els, 'table') as { cells?: string[][] }).cells;
    const s = openSharedTab('participate', tabOf([table]));
    s.run(() => s.editor().editing.commit((els) => cells(els, [['mine', '']]) as Element[]));
    s.save();
    s.peer((els) => cells(els, [['mine', 'theirs']]) as Element[]);
    s.undo();
    s.save();
    expect(s.refused).toEqual([]);
    expect(cells(s.elements())).toEqual([['', 'theirs']]);
    expect(cells(s.stored())).toEqual([['', 'theirs']]);
    s.redo();
    s.save();
    expect(cells(s.stored())).toEqual([['mine', 'theirs']]);
  });

  it('leaves an Editor free to undo a step someone is connected to, the arrow kept', () => {
    const s = openSharedTab('edit', tabOf([start]));
    grow(s);
    s.save();
    const step = s.elements().find((el) => el.type === 'shape' && el.id !== 'start')!;
    const line = {
      ...flowchartConnectors(s.stored(), 'chart')[0]!,
      id: 'line',
      from: { kind: 'pinned', elementId: step.id, anchor: 's' },
      to: { kind: 'free', x: 9, y: 9 },
    } as Element;
    s.peer((els) => [...els, line]);
    s.undo();
    expect(ids(s.elements())).toEqual(['start', 'line']);
    expect(byId(s.elements(), 'line')).toMatchObject({ from: { kind: 'free' } });
  });

  it('undoes a coloured note dropped between two others, closing the gap again', () => {
    const board = [
      { ...createSticky(0, 0), id: 'one' },
      { ...createSticky(200, 0), id: 'two' },
    ];
    const s = openSharedTab('participate', tabOf(board));
    setInsertionSlot({
      atX: 200,
      atY: 60,
      shiftDx: 220,
      shiftedIds: ['two'],
      leftId: 'one',
      rightId: 'two',
      spanTop: 0,
      spanBottom: 120,
    });
    s.run(() => s.editor().creation.dropPaletteItem('sticky', 200, 0));
    s.save();
    expect(s.elements()).toHaveLength(3);
    expect(byId(s.stored(), 'two')).toMatchObject({ x: 420 });
    s.undo();
    s.save();
    expect(json(s.stored())).toEqual(json(board));
    expect(s.refused).toEqual([]);
  });
});
