// @vitest-environment jsdom

// Cmd+D on a multi-selection. It used to hand-roll its own copy, remapping
// arrow pins and nothing else, so element-to-element references on the copies
// still named the originals. These pin that it goes through duplicateElements.

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@liveplanner/project';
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

// docs/specs/006-project/layers.md: a Duplicate never adds to a hidden or locked layer. A connector riding along with the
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
});
