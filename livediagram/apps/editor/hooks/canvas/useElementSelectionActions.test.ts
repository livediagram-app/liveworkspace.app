import { describe, expect, it, vi } from 'vitest';
import type { ArrowElement, Element, ShapeElement, Tab } from '@livediagram/document';
// Aliased to a non-`use` name: this factory takes no React state of its
// own (it just closes over the passed deps), so calling it outside a
// component is fine — the alias keeps react-hooks/rules-of-hooks quiet.
import { useElementSelectionActions as buildSelectionActions } from './useElementSelectionActions';

// track() fires telemetry over the network; stub it out for the unit test.
vi.mock('@/lib/telemetry', () => ({ track: () => {}, titleCaseType: (s: string) => s }));

const shape = (id: string, overrides: Partial<ShapeElement> = {}): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 80,
  ...overrides,
});

const pinnedArrow = (id: string, fromId: string, toId: string): ArrowElement => ({
  id,
  type: 'arrow',
  from: { kind: 'pinned', elementId: fromId, anchor: 'e' },
  to: { kind: 'pinned', elementId: toId, anchor: 'w' },
});

// Build the hook over fake deps. `commit` synchronously applies the
// mapper to `elements` and stashes the result so a test can assert on it.
function setup(
  elements: Element[],
  opts: {
    tabLocked?: boolean;
    selection?: string[];
    onElementsRemoved?: (removed: Element[]) => void;
  } = {},
) {
  const activeTab: Tab = {
    id: 't1',
    name: 'Tab',
    elements,
    ...(opts.tabLocked ? { locked: true } : {}),
  };
  let result: Element[] | null = null;
  let commits = 0;
  const selection = new Set(opts.selection ?? []);
  const actions = buildSelectionActions({
    currentSelectionIds: () => selection,
    readSelection: () => ({ selectedId: opts.selection?.[0] ?? null, multiSelectedIds: selection }),
    activeTab,
    commit: (map) => {
      commits += 1;
      result = map(elements);
    },
    setSelectedId: () => {},
    setEditingId: () => {},
    setMultiSelectedIds: () => {},
    setFormatSourceId: () => {},
    lockedByOther: () => false,
    ...(opts.onElementsRemoved ? { onElementsRemoved: opts.onElementsRemoved } : {}),
    layerLockedIds: new Set<string>(),
    layerInertIds: new Set<string>(),
  });
  return { actions, getResult: () => result, getCommits: () => commits };
}

const ids = (els: Element[] | null) => (els ?? []).map((e) => e.id).sort();

describe('deleteSelected lock protection', () => {
  it('keeps a locked element and never commits when only it is selected', () => {
    const { actions, getResult } = setup([shape('a', { locked: true }), shape('b')], {
      selection: ['a'],
    });
    actions.deleteSelected();
    // Nothing deletable → no commit ran at all.
    expect(getResult()).toBeNull();
  });

  it('deletes unlocked members of a group but spares the locked one', () => {
    const els = [shape('a'), shape('b', { locked: true })];
    const { actions, getResult } = setup(els, { selection: ['a', 'b'] });
    actions.deleteSelected();
    expect(ids(getResult())).toEqual(['b']);
  });

  it('refuses to delete anything when the tab is locked', () => {
    const { actions, getResult } = setup([shape('a'), shape('b')], {
      selection: ['a'],
      tabLocked: true,
    });
    actions.deleteSelected();
    expect(getResult()).toBeNull();
  });

  it('cascades arrows of a deleted element but spares a locked arrow', () => {
    const els = [
      shape('a'),
      shape('b'),
      pinnedArrow('open', 'a', 'b'),
      { ...pinnedArrow('locked', 'a', 'b'), locked: true } as ArrowElement,
    ];
    const { actions, getResult } = setup(els, { selection: ['a'] });
    actions.deleteSelected();
    // 'a' goes, its unlocked arrow cascades away, the locked arrow + 'b' stay.
    expect(ids(getResult())).toEqual(['b', 'locked']);
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Delete / Backspace": the locked arrow's end on the deleted box is
  // freed where it was drawn. Left pinned to a box that was gone, it was drawn and saved at the canvas origin.
  it("frees the locked arrow's end where it was drawn", () => {
    const els = [
      shape('a', { x: 500, y: 500 }),
      shape('b', { x: 900, y: 500 }),
      { ...pinnedArrow('locked', 'a', 'b'), locked: true } as ArrowElement,
    ];
    const { actions, getResult } = setup(els, { selection: ['a'] });
    actions.deleteSelected();
    const arrow = getResult()!.find((el) => el.id === 'locked') as ArrowElement;
    expect(arrow.from).toEqual({ kind: 'free', x: 600, y: 540 });
    expect(arrow.to).toEqual({ kind: 'pinned', elementId: 'b', anchor: 'w' });
  });
});

describe('deleteMultiSelected lock protection', () => {
  it('keeps locked members and deletes the rest', () => {
    const els = [shape('a'), shape('b', { locked: true }), shape('c')];
    const { actions, getResult } = setup(els, { selection: ['a', 'b', 'c'] });
    actions.deleteMultiSelected();
    expect(ids(getResult())).toEqual(['b']);
  });

  it('is a no-op when every member is locked', () => {
    const els = [shape('a', { locked: true }), shape('b', { locked: true })];
    const { actions, getResult } = setup(els, { selection: ['a', 'b'] });
    actions.deleteMultiSelected();
    expect(getResult()).toBeNull();
  });
});

// A mind node takes its branch (docs/specs/009-elements/mind-node.md "Deleting").
describe('deleting a mind node', () => {
  const mind = (id: string, parent?: string, extra: Partial<ShapeElement> = {}) =>
    shape(id, { shape: 'mind-node', ...(parent ? { mindParentId: parent } : {}), ...extra });
  const map = (): Element[] => [
    mind('root'),
    mind('a', 'root'),
    mind('a1', 'a'),
    mind('b', 'root'),
    pinnedArrow('root-a', 'root', 'a'),
    pinnedArrow('a-a1', 'a', 'a1'),
    pinnedArrow('root-b', 'root', 'b'),
  ];

  it('deletes the node, everything under it and their connectors', () => {
    const { actions, getResult } = setup(map(), { selection: ['a'] });
    actions.deleteSelected();
    expect(ids(getResult())).toEqual(['b', 'root', 'root-b']);
  });

  it('cascades from each node of a multi-selection', () => {
    const { actions, getResult } = setup([...map(), shape('loose')], { selection: ['a', 'loose'] });
    actions.deleteMultiSelected();
    expect(ids(getResult())).toEqual(['b', 'root', 'root-b']);
  });

  it('spares a locked node in the branch, and the nodes under it', () => {
    const els = map().map((el) => (el.id === 'a' ? { ...el, locked: true } : el));
    const { actions, getResult } = setup(els, { selection: ['root'] });
    actions.deleteSelected();
    expect(ids(getResult())).toEqual(['a', 'a-a1', 'a1']);
  });
});

// docs/specs/008-canvas/arrow-to-arrow.md: an arrow hung off a connector goes when the connector does, however the
// connector goes, the cascade from a deleted box included.
describe('the arrow cascade reaches arrows hung off arrows', () => {
  const hung = (id: string, onto: string): ArrowElement => ({
    id,
    type: 'arrow',
    from: { kind: 'free', x: 0, y: 0 },
    to: { kind: 'on-arrow', arrowId: onto, t: 0.5 },
  });
  const els = () => [shape('a'), shape('b'), pinnedArrow('x', 'a', 'b'), hung('y', 'x')];

  it('takes the hung arrow with the connector a single delete takes', () => {
    const { actions, getResult } = setup(els(), { selection: ['a'] });
    actions.deleteSelected();
    expect(ids(getResult())).toEqual(['b']);
  });

  it('takes it on a multi-selection delete too', () => {
    const { actions, getResult } = setup([...els(), shape('c')], { selection: ['a', 'c'] });
    actions.deleteMultiSelected();
    expect(ids(getResult())).toEqual(['b']);
  });
});

// docs/specs/009-elements/images.md "Deleting an unused picture": a delete tells the editor what it took.
describe('the elements a delete took', () => {
  it('names them for a single and a multi-selection delete, and nothing when none went', () => {
    const removed: string[][] = [];
    const onElementsRemoved = (els: Element[]) => removed.push(els.map((e) => e.id));
    setup([shape('a'), shape('b')], {
      selection: ['a'],
      onElementsRemoved,
    }).actions.deleteSelected();
    setup([shape('a'), shape('b'), shape('c')], {
      selection: ['a', 'b'],
      onElementsRemoved,
    }).actions.deleteMultiSelected();
    setup([shape('a')], { selection: ['gone'], onElementsRemoved }).actions.deleteSelected();
    expect(removed).toEqual([['a'], ['a', 'b']]);
  });
});

// docs/specs/009-elements/container-shapes.md "What a container shape does": deleting a container shape takes what it
// holds; a locked member stays, and a locked container shape keeps all of it.
describe('deleting a container shape', () => {
  const board = () => [
    shape('folder', { width: 300, height: 300, container: true }),
    shape('file', { x: 20, y: 20, width: 20, height: 20 }),
    shape('pinned', { x: 60, y: 20, width: 20, height: 20, locked: true }),
    shape('away', { x: 900, y: 900 }),
  ];

  it('takes what it holds, but what is locked', () => {
    const { actions, getResult } = setup(board(), { selection: ['folder'] });
    actions.deleteSelected();
    expect(ids(getResult())).toEqual(['away', 'pinned']);
  });

  it('takes it from a marquee too', () => {
    const { actions, getResult } = setup([...board(), shape('other', { x: 900, y: 0 })], {
      selection: ['folder', 'other'],
    });
    actions.deleteMultiSelected();
    expect(ids(getResult())).toEqual(['away', 'pinned']);
  });

  it('leaves everything when the shape is locked', () => {
    const els = board().map((el) => (el.id === 'folder' ? { ...el, locked: true } : el));
    const { actions, getResult } = setup(els, { selection: ['folder'] });
    actions.deleteSelected();
    expect(getResult()).toBeNull();
  });
});

// Owner, 2026-12-18: every container takes what it holds when deleted, nested containers once, in one undoable step.
describe('deleting a container', () => {
  it.each(['frame', 'lane', 'boundary', 'stack'] as const)('a %s takes what it holds', (kind) => {
    const els = [
      shape('c', { shape: kind, width: 300, height: 300 }),
      shape('in', { x: 20, y: 20, width: 20, height: 20 }),
      shape('out', { x: 900, y: 900 }),
    ];
    const { actions, getResult, getCommits } = setup(els, { selection: ['c'] });
    actions.deleteSelected();
    expect(ids(getResult())).toEqual(['out']);
    expect(getCommits()).toBe(1);
  });

  it('takes nested containers and their contents once, whichever are selected', () => {
    const els = [
      shape('outer', { shape: 'frame', width: 600, height: 600 }),
      shape('panel', { x: 20, y: 20, width: 300, height: 300, container: true }),
      shape('item', { x: 40, y: 40, width: 20, height: 20 }),
      shape('out', { x: 900, y: 900 }),
    ];
    const { actions, getResult, getCommits } = setup(els, { selection: ['outer', 'panel'] });
    actions.deleteMultiSelected();
    expect(ids(getResult())).toEqual(['out']);
    expect(getCommits()).toBe(1);
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Quick add": Duplicate takes what the element holds, as the menu's does.
describe('quick add Duplicate', () => {
  it('copies a container with what it holds, clear of the original', () => {
    const box = shape('box', { shape: 'frame', width: 300, height: 200 });
    const inside = shape('inside', { x: 20, y: 60, label: 'kept' });
    const s = setup([box, inside], { selection: ['box'] });
    s.actions.spawnConnectSelected('right', 'duplicate');
    const made = s.getResult()!.slice(2) as ShapeElement[];
    expect(made.map((el) => [el.shape, el.x, el.label])).toEqual([
      ['frame', 340, undefined],
      ['square', 360, 'kept'],
    ]);
  });
});

describe('spawnConnectSelected duplicate', () => {
  it('takes the badges on the element, as a Duplicate does', () => {
    const badge = shape('badge', {
      shape: 'badge',
      attachedTo: 'a',
      attachAt: 'top-right',
      x: 88,
      y: -12,
      width: 24,
      height: 24,
    });
    const { actions, getResult } = setup([shape('a'), badge], { selection: ['a'] });
    actions.spawnConnectSelected('right', 'duplicate');
    const [host, mark] = getResult()!.slice(2) as ShapeElement[];
    expect(getResult()).toHaveLength(4);
    expect(mark).toMatchObject({ shape: 'badge', attachedTo: host!.id });
    expect(mark!.x - 88).toBe(host!.x);
  });

  it('takes what a container holds', () => {
    const frame = shape('a', { container: true, width: 300, height: 300 });
    const { actions, getResult } = setup([frame, shape('in', { x: 50, y: 50 })], {
      selection: ['a'],
    });
    actions.spawnConnectSelected('right', 'duplicate');
    expect(getResult()).toHaveLength(4);
  });
});
