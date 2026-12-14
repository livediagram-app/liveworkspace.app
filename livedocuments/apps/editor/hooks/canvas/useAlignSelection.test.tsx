// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  layOutPages,
  pagesOf,
  type Element,
  type LaidOutPage,
  type Tab,
} from '@livedocuments/document';
import { track } from '@/lib/telemetry';
import { useAlignSelection } from './useAlignSelection';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// liveworkspace/docs/specs/011-workbench/align-and-distribute.md "One step": every entry point's one commit.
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
  rebind?: boolean;
  layers?: Tab['layers'];
  pages?: LaidOutPage[];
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
      pages: opts.pages ?? [],
      commit,
      autoRebindArrowsRef: { current: opts.rebind ?? false },
    }),
  ).result;
  return {
    run: hook.current.run,
    commit,
    at: (id: string) => elements.find((e) => e.id === id) as Element & { x: number; y: number },
    get elements() {
      return elements;
    },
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

  it('rebinds arrows pinned to what moved when the preference is on', () => {
    const arrow: Element = {
      id: 'ar',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    };
    const h = harness({
      elements: [sq('a', 0, 0), sq('b', 300, 400), arrow],
      multi: ['a', 'b'],
      rebind: true,
    });
    h.run({ kind: 'align', edge: 'left' });
    expect(h.at('b').x).toBe(0);
    // Stacked now, the arrow leaves the bottom of one and enters the top of the other.
    const moved = h.elements.find((e) => e.id === 'ar') as Extract<Element, { type: 'arrow' }>;
    expect(moved.from).toMatchObject({ kind: 'pinned', elementId: 'a' });
  });

  it('holds an element on a locked layer', () => {
    const h = harness({
      elements: [sq('a', 0, 0), sq('b', 200, 300, { layerId: 'L' })],
      multi: ['a', 'b'],
      layers: [
        { id: 'base', name: 'Base' },
        { id: 'L', name: 'L', locked: true },
      ],
    });
    h.run({ kind: 'align', edge: 'top' });
    expect([h.at('a').y, h.at('b').y]).toEqual([0, 300]);
  });

  it('aligns one element to the page under it, and holds what is on a locked page', () => {
    const [page] = layOutPages(pagesOf({ pages: [{ id: 'p1', orientation: 'landscape' }] }));
    const r = page!.rect;
    const h = harness({ elements: [sq('a', r.x + 10, r.y + 10)], selected: 'a', pages: [page!] });
    expect(h.run({ kind: 'align', edge: 'right' })).toBe(true);
    expect(h.at('a').x).toBe(r.x + r.width - 100);
    const lockedPage = { ...page!, locked: true as const };
    const held = harness({
      elements: [sq('a', r.x + 10, r.y + 10), sq('b', r.x + 300, r.y + 300)],
      multi: ['a', 'b'],
      pages: [lockedPage],
    });
    held.run({ kind: 'align', edge: 'left' });
    expect(held.at('b').x).toBe(r.x + 300);
    const off = harness({ elements: [sq('a', -9000, -9000)], selected: 'a', pages: [page!] });
    expect(off.run({ kind: 'align', edge: 'left' })).toBe(false);
  });

  it('refuses what the selection does not offer, and a Viewer', () => {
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
  });

  it('leaves the board as it is when everything is already aligned', () => {
    const els = [sq('a', 0, 0), sq('b', 0, 300)];
    const h = harness({ elements: els, multi: ['a', 'b'] });
    h.run({ kind: 'align', edge: 'left' });
    expect(h.elements).toBe(els);
  });
});
