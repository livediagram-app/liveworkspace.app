// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@liveplanner/project';
import { track } from '@/lib/telemetry';
import { alignHeldIds, useAlignSelection } from './useAlignSelection';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// liveworkspace/docs/specs/011-workbench/align-and-distribute.md "One step, shared": one commit per action.
const sq = (id: string, x: number, y: number, extra: Partial<Element> = {}): Element =>
  ({ ...createShape('square', x, y), id, width: 100, height: 100, ...extra }) as Element;

function harness(opts: { elements: Element[]; multi?: string[]; readOnly?: boolean }) {
  let elements = opts.elements;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    elements = map(elements);
  });
  const { result } = renderHook(() =>
    useAlignSelection({
      isReadOnly: opts.readOnly ?? false,
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(opts.multi ?? []) }),
      activeTab: { id: 't', name: 'T', elements },
      commit,
      autoRebindArrowsRef: { current: false },
    }),
  );
  return {
    run: result.current.run,
    commit,
    at: (id: string) => elements.find((e) => e.id === id) as Element & { x: number; y: number },
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('useAlignSelection', () => {
  it('aligns in one commit, with its telemetry, keeping a locked member still', () => {
    const h = harness({
      elements: [sq('a', 0, 0), sq('b', 200, 300), sq('l', 400, 100, { locked: true })],
      multi: ['a', 'b', 'l'],
    });
    expect(h.run({ kind: 'align', edge: 'bottom' })).toBe(true);
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect([h.at('a').y, h.at('b').y, h.at('l').y]).toEqual([300, 300, 100]);
    expect(track).toHaveBeenCalledWith('Element', 'Changed', 'AlignBottom');
  });

  it('refuses Distribute under three, and a Viewer', () => {
    const two = harness({ elements: [sq('a', 0, 0), sq('b', 10, 10)], multi: ['a', 'b'] });
    expect(two.run({ kind: 'distribute', axis: 'vertical' })).toBe(false);
    const viewer = harness({
      elements: [sq('a', 0, 0), sq('b', 10, 10)],
      multi: ['a', 'b'],
      readOnly: true,
    });
    expect(viewer.run({ kind: 'align', edge: 'left' })).toBe(false);
    expect(two.commit).not.toHaveBeenCalled();
    expect(viewer.commit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });
});

describe('alignHeldIds', () => {
  it('holds locked elements, a locked layer and what a stack lays out', () => {
    const els: Element[] = [
      sq('locked', 0, 0, { locked: true }),
      sq('layered', 0, 300, { layerId: 'L' }),
      { ...createShape('stack', 8000, 0), id: 'stack', width: 400, height: 200 },
      sq('stacked', 8010, 10),
      sq('free', 9000, 0),
    ];
    const layers = [
      { id: 'base', name: 'Base' },
      { id: 'L', name: 'L', locked: true },
    ];
    expect([...alignHeldIds(els, layers)].sort()).toEqual(['layered', 'locked', 'stacked']);
  });
});
