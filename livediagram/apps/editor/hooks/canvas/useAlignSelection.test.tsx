// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { track } from '@/lib/telemetry';
import { useAlignSelection } from './useAlignSelection';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// liveworkspace/docs/specs/011-workbench/align-and-distribute.md "One step": the editor's one commit.
const sq = (id: string, x: number, y: number, extra = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 100,
  ...extra,
});

function harness(opts: {
  elements: Element[];
  selected?: string;
  multi?: string[];
  readOnly?: boolean;
  layers?: Tab['layers'];
}) {
  let elements = opts.elements;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    elements = map(elements);
  });
  const hook = renderHook(() =>
    useAlignSelection({
      isReadOnly: opts.readOnly ?? false,
      readSelection: () => ({
        selectedId: opts.selected ?? null,
        multiSelectedIds: new Set(opts.multi ?? []),
      }),
      get activeTab() {
        return { id: 't', name: 'T', elements, layers: opts.layers } as Tab;
      },
      commit,
      autoRebindArrowsRef: { current: false },
    }),
  ).result;
  return {
    run: hook.current.run,
    commit,
    at: (id: string) => elements.find((e) => e.id === id) as Element & { x: number; y: number },
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('useAlignSelection', () => {
  it('aligns a multi-selection in one commit, with its telemetry, keeping a locked member still', () => {
    const h = harness({
      elements: [sq('a', 0, 0), sq('b', 200, 300), sq('l', 400, 100, { locked: true })],
      multi: ['a', 'b', 'l'],
    });
    expect(h.run({ kind: 'align', edge: 'bottom' })).toBe(true);
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect([h.at('a').y, h.at('b').y, h.at('l').y]).toEqual([300, 300, 100]);
    expect(track).toHaveBeenCalledWith('Element', 'Changed', 'AlignBottom');
  });

  it('keeps an element on a locked layer still', () => {
    const h = harness({
      elements: [sq('a', 0, 0, { layerId: 'L' }), sq('b', 200, 300, { layerId: 'base' })],
      multi: ['a', 'b'],
      layers: [
        { id: 'base', name: 'Base' },
        { id: 'L', name: 'L', locked: true },
      ],
    });
    h.run({ kind: 'align', edge: 'left' });
    expect([h.at('a').x, h.at('b').x]).toEqual([0, 0]);
  });

  it('refuses one element, Distribute under three, and a Viewer', () => {
    const one = harness({ elements: [sq('a', 0, 0)], selected: 'a' });
    expect(one.run({ kind: 'align', edge: 'left' })).toBe(false);
    const two = harness({ elements: [sq('a', 0, 0), sq('b', 10, 10)], multi: ['a', 'b'] });
    expect(two.run({ kind: 'distribute', axis: 'vertical' })).toBe(false);
    const viewer = harness({
      elements: [sq('a', 0, 0), sq('b', 10, 10)],
      multi: ['a', 'b'],
      readOnly: true,
    });
    expect(viewer.run({ kind: 'align', edge: 'left' })).toBe(false);
    expect(one.commit).not.toHaveBeenCalled();
    expect(two.commit).not.toHaveBeenCalled();
    expect(viewer.commit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });
});
