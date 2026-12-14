// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@liveworkspace/element-model/element';
import { useAlignSelection, type AlignSelectionDeps } from './useAlignSelection';

// liveworkspace/docs/specs/011-workbench/align-and-distribute.md "One step": every editor's one commit.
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

function harness(
  opts: {
    elements: Element[];
    selected?: string;
    multi?: string[];
    readOnly?: boolean;
  } & Partial<Pick<AlignSelectionDeps<Element>, 'pageTarget' | 'afterMove'>>,
) {
  let elements = opts.elements;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    elements = map(elements);
  });
  const track = vi.fn();
  const { result } = renderHook(() =>
    useAlignSelection<Element>({
      isReadOnly: opts.readOnly ?? false,
      readSelection: () => ({
        selectedId: opts.selected ?? null,
        multiSelectedIds: new Set(opts.multi ?? []),
      }),
      elements,
      commit,
      heldIds: (els) => new Set(els.filter((e) => e.locked === true).map((e) => e.id)),
      pageTarget: opts.pageTarget,
      afterMove: opts.afterMove,
      track,
    }),
  );
  return {
    run: result.current.run,
    commit,
    track,
    at: (id: string) => elements.find((e) => e.id === id) as Element & { x: number; y: number },
    get elements() {
      return elements;
    },
  };
}

afterEach(cleanup);

describe('useAlignSelection', () => {
  it('aligns a multi-selection in one commit, with its telemetry, keeping a held member still', () => {
    const afterMove = vi.fn((els: Element[], _moved: Set<string>) => els);
    const h = harness({
      elements: [sq('a', 0, 0), sq('b', 200, 300), sq('l', 400, 100, { locked: true })],
      multi: ['a', 'b', 'l'],
      afterMove,
    });
    expect(h.run({ kind: 'align', edge: 'bottom' })).toBe(true);
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect([h.at('a').y, h.at('b').y, h.at('l').y]).toEqual([300, 300, 100]);
    expect(h.track).toHaveBeenCalledWith('AlignBottom');
    expect([...afterMove.mock.calls[0]![1]]).toEqual(['a']);
  });

  it('aligns one element to the box its editor names, and offers nothing without one', () => {
    const page = harness({
      elements: [sq('a', 10, 10)],
      selected: 'a',
      pageTarget: () => ({ x: 0, y: 0, width: 500, height: 500 }),
    });
    expect(page.run({ kind: 'align', edge: 'centre' })).toBe(true);
    expect(page.at('a').x).toBe(200);
    expect(page.run({ kind: 'distribute', axis: 'horizontal' })).toBe(false);
    const bare = harness({ elements: [sq('a', 10, 10)], selected: 'a' });
    expect(bare.run({ kind: 'align', edge: 'left' })).toBe(false);
    expect(bare.commit).not.toHaveBeenCalled();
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
    expect(viewer.track).not.toHaveBeenCalled();
  });

  it('leaves the board as it is when everything is already aligned', () => {
    const afterMove = vi.fn((els: Element[], _moved: Set<string>) => els);
    const els = [sq('a', 0, 0), sq('b', 0, 300)];
    const h = harness({ elements: els, multi: ['a', 'b'], afterMove });
    h.run({ kind: 'align', edge: 'left' });
    expect(h.elements).toBe(els);
    expect(afterMove).not.toHaveBeenCalled();
  });
});
