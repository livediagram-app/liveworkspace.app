// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@liveworkspace/element-model/element';
import {
  useAlignSelection,
  useAlignSelectionOf,
  type AlignArrange,
  type AlignSelectionDeps,
} from './useAlignSelection';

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

// An editor whose elements are its own binds its arrangement (livehuddle's Rooms carry their Doors).
describe('useAlignSelectionOf', () => {
  type Piece = { id: string; at: number };
  function of(
    arrange: AlignArrange<Piece>,
    multi: string[],
    memberCount?: AlignSelectionDeps<Piece>['memberCount'],
  ) {
    let elements: Piece[] = [
      { id: 'a', at: 0 },
      { id: 'b', at: 5 },
      { id: 'c', at: 9 },
    ];
    const commit = vi.fn((map: (els: Piece[]) => Piece[]) => {
      elements = map(elements);
    });
    const track = vi.fn();
    const { result } = renderHook(() =>
      useAlignSelectionOf<Piece>({
        isReadOnly: false,
        readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(multi) }),
        elements,
        commit,
        heldIds: () => new Set(['c']),
        track,
        arrange,
        memberCount,
      }),
    );
    return {
      run: result.current.run,
      commit,
      track,
      get elements() {
        return elements;
      },
    };
  }

  it('runs the editor arrangement over the selection, with what holds still, in one commit', () => {
    const arrange = vi.fn<AlignArrange<Piece>>((els, ids) => ({
      elements: els.map((p) => (ids.has(p.id) ? { ...p, at: 0 } : p)),
      movedIds: new Set(['b']),
    }));
    const h = of(arrange, ['a', 'b', 'c']);
    expect(h.run({ kind: 'distribute', axis: 'horizontal' })).toBe(true);
    expect(h.commit).toHaveBeenCalledTimes(1);
    const [, ids, action, held, target] = arrange.mock.calls[0]!;
    expect([...ids]).toEqual(['a', 'b', 'c']);
    expect(action).toEqual({ kind: 'distribute', axis: 'horizontal' });
    expect([...held]).toEqual(['c']);
    expect(target).toBeNull();
    expect(h.elements.map((p) => p.at)).toEqual([0, 0, 0]);
    expect(h.track).toHaveBeenCalledWith('DistributeHorizontally');
  });

  it('keeps the board itself when the arrangement moves nothing', () => {
    const h = of(
      (els) => ({ elements: els.map((p) => ({ ...p })), movedIds: new Set() }),
      ['a', 'b'],
    );
    const before = h.elements;
    h.run({ kind: 'align', edge: 'left' });
    expect(h.elements).toBe(before);
  });

  it('counts the members the editor names: three selected with two that move offer no Distribute', () => {
    const arrange = vi.fn<AlignArrange<Piece>>((els) => ({ elements: els, movedIds: new Set() }));
    const h = of(arrange, ['a', 'b', 'c'], (_els, ids) => ids.size - 1);
    expect(h.run({ kind: 'distribute', axis: 'horizontal' })).toBe(false);
    expect(h.commit).not.toHaveBeenCalled();
    expect(h.track).not.toHaveBeenCalled();
    expect(h.run({ kind: 'align', edge: 'left' })).toBe(true);
    expect(h.track).toHaveBeenCalledWith('AlignLeft');
  });
});
