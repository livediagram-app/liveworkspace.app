// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  createArrow,
  createShape,
  type Element,
  type ShapeElement,
  type StickyElement,
  type Tab,
} from '@livediagram/document';
import { DEFAULT_FORMAT_CONFIG, type FormatMode } from '@liveworkspace/workbench/lib/format-config';
import type { InsertionSlot } from '@/lib/insert-between';
import { freshStarterIds, structureStarter } from '@/lib/structure-starters';
import { useElementHelpers } from './useElementHelpers';

const telemetry = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/telemetry', () => telemetry);

// A row of three 200x200 notes with 72 gaps.
const note = (id: string, x: number): StickyElement => ({
  id,
  type: 'sticky',
  x,
  y: 0,
  width: 200,
  height: 200,
});
const ROW: Element[] = [note('a', 0), note('b', 272), note('c', 544)];

const SLOT: InsertionSlot = {
  atX: 272,
  atY: 100,
  shiftDx: 272,
  shiftedIds: ['b', 'c'],
  leftId: 'a',
  rightId: 'b',
  spanTop: -40,
  spanBottom: 240,
};

function harness(elements: Element[] = ROW) {
  const tab: Tab = { id: 't1', name: 'Tab 1', elements };
  const commitTabs = vi.fn();
  const { result } = renderHook(() =>
    useElementHelpers({
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
      activeId: 't1',
      activeTab: tab,
      editsBlocked: false,
      formatSourceId: null,
      formatConfig: { mode: 'keep', groups: {} } as never,
      getViewportCenter: () => ({ x: 0, y: 0 }),
      commit: vi.fn(),
      commitTabs,
      setSelectedId: vi.fn(),
      setMultiSelectedIds: vi.fn(),
      setEditingId: vi.fn(),
      setFormatSourceId: vi.fn(),
    }),
  );
  return { helpers: result.current, commitTabs, tab };
}

// The x of every element on the tab the single commit produced.
function committedXs(commitTabs: ReturnType<typeof vi.fn>, against: Element[]): number[] {
  const updater = commitTabs.mock.calls[0]![0] as (tabs: Tab[]) => Tab[];
  const next = updater([{ id: 't1', name: 'Tab 1', elements: against }]);
  return next[0]!.elements.map((el) => (el as StickyElement).x);
}

describe('addBoxedAt with an insertion slot (docs/specs/021-event-storming/event-storming.md)', () => {
  it('commits the ripple and the new note as ONE change', () => {
    const { helpers, commitTabs } = harness();
    helpers.addBoxedAt(372, 100, (x) => note('new', x), {
      edit: true,
      insertion: SLOT,
    });
    // One history entry: one Undo has to take back both halves of the insert.
    expect(commitTabs).toHaveBeenCalledTimes(1);
    expect(committedXs(commitTabs, ROW)).toEqual([0, 544, 816, 272]);
  });

  it('ripples the LIVE board, not the snapshot the drag started from', () => {
    const { helpers, commitTabs } = harness();
    helpers.addBoxedAt(372, 100, (x) => note('new', x), { insertion: SLOT });
    // A peer moved 'c' further out while the drag was in flight. The commit
    // runs against what the tab holds NOW, so their move survives (shifted),
    // instead of being reverted to the position the drag remembered.
    const live: Element[] = [note('a', 0), note('b', 272), note('c', 900)];
    expect(committedXs(commitTabs, live)).toEqual([0, 544, 1172, 272]);
  });

  it('lands the note exactly where the preview promised', () => {
    const { helpers, commitTabs } = harness();
    // The drop point is the slot's centre (the preview publishes it through
    // the drag's snap channel), and placeBoxed centres the element on it.
    helpers.addBoxedAt(372, 100, (x, y) => ({ ...note('new', x), y }), {
      insertion: SLOT,
    });
    expect(committedXs(commitTabs, ROW).at(-1)).toBe(SLOT.atX);
  });

  it('leaves an ordinary drop alone', () => {
    const { helpers, commitTabs } = harness();
    helpers.addBoxedAt(372, 100, (x) => note('new', x), { edit: true });
    expect(committedXs(commitTabs, ROW)).toEqual([0, 272, 544, 272]);
  });

  it('refuses to touch the board when edits are blocked', () => {
    const tab: Tab = { id: 't1', name: 'Tab 1', elements: ROW };
    const commitTabs = vi.fn();
    const { result } = renderHook(() =>
      useElementHelpers({
        readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
        activeId: 't1',
        activeTab: tab,
        editsBlocked: true,
        formatSourceId: null,
        formatConfig: { mode: 'keep', groups: {} } as never,
        getViewportCenter: () => ({ x: 0, y: 0 }),
        commit: vi.fn(),
        commitTabs,
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        setEditingId: vi.fn(),
        setFormatSourceId: vi.fn(),
      }),
    );
    result.current.addBoxedAt(372, 100, (x) => note('new', x), {
      insertion: SLOT,
    });
    expect(commitTabs).not.toHaveBeenCalled();
  });
});

// The Format tool is the only painter (docs/specs/008-canvas/format-panel.md): its
// Mode alone decides whether the brush stays loaded after a paint.
describe('applyFormatFromSource', () => {
  function paintHarness(
    mode: FormatMode,
    source = 'a',
    lock: { element?: string; layer?: string; tab?: boolean } = {},
  ) {
    const line: Element = { ...createArrow(0, 0, 10, 0), id: 'line' };
    const elements = [...ROW, line].map((el) =>
      el.id === lock.element ? { ...el, locked: true } : el,
    );
    const tab: Tab = { id: 't1', name: 'Tab 1', elements, ...(lock.tab ? { locked: true } : {}) };
    const commit = vi.fn();
    const setFormatSourceId = vi.fn();
    const { result } = renderHook(() =>
      useElementHelpers({
        readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
        activeId: 't1',
        activeTab: tab,
        editsBlocked: false,
        layerInertIds: new Set(lock.layer ? [lock.layer] : []),
        formatSourceId: source,
        formatConfig: { ...DEFAULT_FORMAT_CONFIG, mode },
        getViewportCenter: () => ({ x: 0, y: 0 }),
        commit,
        commitTabs: vi.fn(),
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        setEditingId: vi.fn(),
        setFormatSourceId,
      }),
    );
    return { paint: result.current.applyFormatFromSource, commit, setFormatSourceId };
  }

  it('keeps the brush loaded in Keep painting', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('keep');
    paint('b');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(setFormatSourceId).not.toHaveBeenCalled();
  });

  it('empties the brush after one paint in Paint once', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('once');
    paint('b');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(setFormatSourceId).toHaveBeenCalledWith(null);
  });

  it('keeps a Paint once brush loaded on a tap that paints nothing', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('once');
    telemetry.track.mockClear();
    paint('a'); // the source itself
    paint('line'); // the other kind: a note's look onto an arrow
    expect(commit).not.toHaveBeenCalled();
    expect(setFormatSourceId).not.toHaveBeenCalled();
    expect(telemetry.track).not.toHaveBeenCalled();
  });

  it('empties the brush once its source is gone', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('keep', 'deleted');
    paint('b');
    expect(commit).not.toHaveBeenCalled();
    expect(setFormatSourceId).toHaveBeenCalledWith(null);
  });

  // docs/specs/008-canvas/format-panel.md "Locks": a lock holds an element's look as well as its place.

  it('paints nothing onto a locked element, and keeps the brush loaded', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('once', 'a', { element: 'b' });
    telemetry.track.mockClear();
    paint('b');
    expect(commit).not.toHaveBeenCalled();
    expect(setFormatSourceId).not.toHaveBeenCalled();
    expect(telemetry.track).not.toHaveBeenCalled();
  });

  it('paints nothing on a locked tab', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('once', 'a', { tab: true });
    telemetry.track.mockClear();
    paint('b');
    expect(commit).not.toHaveBeenCalled();
    expect(setFormatSourceId).not.toHaveBeenCalled();
    expect(telemetry.track).not.toHaveBeenCalled();
  });

  it('paints nothing onto an element on a locked layer', () => {
    const { paint, commit, setFormatSourceId } = paintHarness('once', 'a', { layer: 'b' });
    telemetry.track.mockClear();
    paint('b');
    expect(commit).not.toHaveBeenCalled();
    expect(setFormatSourceId).not.toHaveBeenCalled();
    expect(telemetry.track).not.toHaveBeenCalled();
  });

  it('still lends a locked source its look', () => {
    const { paint, commit } = paintHarness('keep', 'a', { element: 'a' });
    paint('b');
    expect(commit).toHaveBeenCalledTimes(1);
  });
});

// A structure dragged from the palette (Work Tracker 1978): the starter grown from the dropped first node lands with
// it as ONE change, centred where it was dropped, selected whole with no label open (Work Tracker 1984).
describe('addBoxedAt with a starter', () => {
  function dropHarness() {
    const commitTabs = vi.fn();
    const setSelectedId = vi.fn();
    const setMultiSelectedIds = vi.fn();
    const setEditingId = vi.fn();
    const tab: Tab = { id: 't1', name: 'Tab 1', elements: ROW };
    const { result } = renderHook(() =>
      useElementHelpers({
        readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
        activeId: 't1',
        activeTab: tab,
        editsBlocked: false,
        formatSourceId: null,
        formatConfig: DEFAULT_FORMAT_CONFIG,
        getViewportCenter: () => ({ x: 0, y: 0 }),
        commit: vi.fn(),
        commitTabs,
        setSelectedId,
        setMultiSelectedIds,
        setEditingId,
        setFormatSourceId: vi.fn(),
      }),
    );
    return {
      helpers: result.current,
      commitTabs,
      setSelectedId,
      setMultiSelectedIds,
      setEditingId,
    };
  }
  const tabOf = (): Tab => ({ id: 't1', name: 'Tab 1', elements: ROW });
  const elementsOf = (commitTabs: ReturnType<typeof vi.fn>) => {
    const updater = commitTabs.mock.calls[0]![0] as (tabs: Tab[]) => Tab[];
    return updater([{ id: 't1', name: 'Tab 1', elements: ROW }])[0]!.elements;
  };

  it('lands the grown starter after what was there, in one commit, every element selected and no label open', () => {
    const { helpers, commitTabs, setSelectedId, setMultiSelectedIds, setEditingId } = dropHarness();
    helpers.addBoxedAt(600, 400, (x, y) => createShape('mind-node', x, y), {
      edit: true,
      grow: (el) =>
        structureStarter({ type: 'shape', kind: 'mind-node' }, el, tabOf(), freshStarterIds),
    });
    expect(commitTabs).toHaveBeenCalledTimes(1);
    const elements = elementsOf(commitTabs);
    expect(elements.slice(0, 3)).toEqual(ROW);
    const [root, ...grown] = elements.slice(3);
    expect(root).toMatchObject({ shape: 'mind-node', label: 'Main idea' });
    const box = root as ShapeElement;
    expect([box.x + box.width / 2, box.y + box.height / 2]).toEqual([600, 400]);
    expect(grown.filter((e) => e.type === 'shape')).toHaveLength(4);
    expect(setSelectedId).toHaveBeenCalledWith(null);
    expect(setMultiSelectedIds).toHaveBeenCalledWith(new Set(elements.slice(3).map((e) => e.id)));
    expect(setEditingId).not.toHaveBeenCalled();
  });

  it('selects nothing when the drop asks not to', () => {
    const { helpers, setSelectedId, setMultiSelectedIds, setEditingId } = dropHarness();
    helpers.addBoxedAt(0, 0, (x, y) => createShape('mind-node', x, y), {
      edit: true,
      select: false,
      grow: (el) =>
        structureStarter({ type: 'shape', kind: 'mind-node' }, el, tabOf(), freshStarterIds),
    });
    expect(setSelectedId).not.toHaveBeenCalled();
    expect(setMultiSelectedIds).not.toHaveBeenCalled();
    expect(setEditingId).not.toHaveBeenCalled();
  });

  it('keeps a single shape drop selected and open for typing', () => {
    const { helpers, setSelectedId, setMultiSelectedIds, setEditingId } = dropHarness();
    helpers.addBoxedAt(0, 0, (x, y) => createShape('square', x, y), {
      edit: true,
      grow: () => null,
    });
    expect(setSelectedId).toHaveBeenCalledWith(expect.any(String));
    const id = setSelectedId.mock.calls[0]![0] as string;
    expect(setEditingId).toHaveBeenCalledWith(id);
    expect(setMultiSelectedIds).not.toHaveBeenCalled();
  });

  it('lands the element alone when the grow finds no structure', () => {
    const { helpers, commitTabs } = dropHarness();
    helpers.addBoxedAt(0, 0, (x, y) => createShape('square', x, y), { grow: () => null });
    expect(elementsOf(commitTabs)).toHaveLength(ROW.length + 1);
  });
});
