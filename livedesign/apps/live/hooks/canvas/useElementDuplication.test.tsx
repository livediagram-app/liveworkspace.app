// @vitest-environment jsdom

// Cmd+D on a multi-selection. It used to hand-roll its own copy, remapping
// arrow pins and nothing else, so element-to-element references on the copies
// still named the originals. These pin that it goes through duplicateElements.

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@livedesign/design';
import { useElementDuplication } from './useElementDuplication';

const shape = (id: string, extra: Partial<ShapeElement> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 50,
  height: 50,
  ...extra,
});

function duplicate(elements: Element[], selected: string[]): Element[] {
  let committed: Element[] = elements;
  const { result } = renderHook(() =>
    useElementDuplication({
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(selected) }),
      activeTab: { id: 't', name: 'T', elements },
      commit: (m) => {
        committed = m(committed);
      },
      setSelectedId: vi.fn(),
      setMultiSelectedIds: vi.fn(),
    }),
  );
  result.current.duplicateMultiSelected();
  return committed.slice(elements.length);
}

describe('duplicateMultiSelected', () => {
  it('brings along a connector between two copied boxes', () => {
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'x', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'y', anchor: 'w' },
    } as Element;
    const copies = duplicate([shape('x'), shape('y'), arrow], ['x', 'y']);
    expect(copies.filter((c) => c.type === 'arrow')).toHaveLength(1);
  });

  it('slides a copy riding two other arrows clear of the original', () => {
    const line = (id: string, y: number) => ({
      id,
      type: 'arrow',
      from: { kind: 'free', x: 0, y },
      to: { kind: 'free', x: 100, y },
    });
    const bridge = {
      id: 'c',
      type: 'arrow',
      from: { kind: 'on-arrow', arrowId: 'a', t: 0.5 },
      to: { kind: 'on-arrow', arrowId: 'b', t: 0.5 },
    };
    const board = [line('a', 0), line('b', 80), bridge] as Element[];
    const [copy] = duplicate(board, ['c']);
    expect(copy).toMatchObject({
      from: { arrowId: 'a', t: 0.6 },
      to: { arrowId: 'b', t: 0.6 },
    });
  });
});

describe('duplicateSelected', () => {
  it('lets a lone copy of an attached badge go of its host, offset beside the original', () => {
    const host = shape('h', { width: 200, height: 100 });
    const badge = {
      ...shape('b', { shape: 'badge', x: -12, y: -12, width: 24, height: 24, label: '1' }),
      attachedTo: 'h',
      attachAt: 'top-left',
    } as Element;
    let committed: Element[] = [host, badge];
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: 'b', multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements: committed },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    const copy = committed[2] as ShapeElement;
    expect(copy.attachedTo).toBeUndefined();
    expect(copy.attachAt).toBeUndefined();
    expect(copy.x).not.toBe(-12);
  });
});

// docs/specs/006-design/layers.md: a Duplicate never adds to a hidden or locked layer. A connector or badge riding along with the
// selection from such a layer was copied onto it, where the copy could not be seen, or moved, or deleted.
describe('a duplicate with riders on a hidden or locked layer', () => {
  const layers = [
    { id: 'open', name: 'Layer 1' },
    { id: 'shut', name: 'Layer 2', locked: true },
    { id: 'hidden', name: 'Layer 3', visible: false },
  ];
  const connector = (id: string, layerId: string) =>
    ({
      id,
      type: 'arrow',
      layerId,
      from: { kind: 'pinned', elementId: 'x', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'y', anchor: 'w' },
    }) as Element;

  function run(elements: Element[], selectedId: string | null, multi: string[]): Element[] {
    let committed: Element[] = elements;
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId, multiSelectedIds: new Set(multi) }),
        activeTab: { id: 't', name: 'T', elements, layers },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
      }),
    );
    if (multi.length > 0) result.current.duplicateMultiSelected();
    else result.current.duplicateSelected();
    return committed.slice(elements.length);
  }

  it('puts connectors copied off a locked or hidden layer on the copied boxes layer', () => {
    const copies = run(
      [
        shape('x', { layerId: 'open' }),
        shape('y', { layerId: 'open' }),
        connector('a', 'shut'),
        connector('b', 'hidden'),
      ],
      null,
      ['x', 'y'],
    );
    expect(copies).toHaveLength(4);
    expect(copies.map((c) => c.layerId)).toEqual(['open', 'open', 'open', 'open']);
  });

  it("puts a badge copied off a locked layer on its host copy's layer", () => {
    const badge = {
      ...shape('b', { shape: 'badge', width: 24, height: 24, label: '1', layerId: 'shut' }),
      attachedTo: 'h',
      attachAt: 'top-left',
    } as Element;
    const copies = run([shape('h', { layerId: 'open' }), badge], 'h', []);
    expect(copies.map((c) => c.layerId)).toEqual(['open', 'open']);
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "A closed shape can hold things too": a container shape's copy takes
// what it holds, one shape selected or many; so does a frame's (owner, 2026-12-18).
describe('duplicating a container shape', () => {
  const board = (): Element[] => [
    shape('panel', { width: 300, height: 300, container: true }),
    shape('item', { x: 20, y: 20, width: 20, height: 20 }),
    shape('frame', { shape: 'frame', x: 600, width: 300, height: 300 }),
    shape('in-frame', { x: 620, y: 20, width: 20, height: 20 }),
  ];

  function duplicateOne(elements: Element[], id: string): Element[] {
    let committed = elements;
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: id, multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    return committed.slice(elements.length);
  }

  it('copies what it holds with it', () => {
    expect(duplicateOne(board(), 'panel')).toHaveLength(2);
    expect(duplicate(board(), ['panel', 'frame'])).toHaveLength(4);
  });

  it('slides a lone copy riding two other arrows clear of the original', () => {
    const line = {
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 9, y: 9 },
    };
    const [copy] = duplicateOne(
      [
        { ...line, id: 'a' },
        { ...line, id: 'b' },
        {
          id: 'c',
          type: 'arrow',
          from: { kind: 'on-arrow', arrowId: 'a', t: 1 },
          to: { kind: 'on-arrow', arrowId: 'b', t: 0.25 },
        },
      ] as Element[],
      'c',
    );
    expect(copy).toMatchObject({ from: { t: 0.9 }, to: { t: 0.35 } });
  });

  it('copies a frame with what it holds', () => {
    expect(duplicateOne(board(), 'frame')).toHaveLength(2);
  });

  // docs/specs/009-elements/components.md "Editing the main": a copy never carries a member's mark.
  it('drops the edit session mark from a lone copy of an arrow', () => {
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 9, y: 9 },
      componentMember: { instanceId: 'i', elementId: 'a' },
    } as Element;
    let committed: Element[] = [arrow];
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: 'a', multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements: committed },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    expect(committed).toHaveLength(2);
    expect(committed[1]!.componentMember).toBeUndefined();
  });
});
