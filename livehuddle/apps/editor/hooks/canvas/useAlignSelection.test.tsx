// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element, type ShapeElement, type Tab } from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { useAlignSelection } from './useAlignSelection';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/canvas-and-palette.md "Align and Distribute": the Space's one commit.
const at = (kind: string, id: string, x: number, y: number, more: Partial<ShapeElement> = {}) =>
  ({ ...createShape(kind as ShapeElement['shape'], x, y), id, x, y, ...more }) as ShapeElement;

function harness(opts: {
  elements: Element[];
  multi: string[];
  readOnly?: boolean;
  heldBy?: string[];
}) {
  let elements = opts.elements;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    elements = map(elements);
  });
  const held = new Set(opts.heldBy ?? []);
  const hook = renderHook(() =>
    useAlignSelection({
      isReadOnly: opts.readOnly ?? false,
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(opts.multi) }),
      get activeTab() {
        return { id: 't', name: 'T', elements } as Tab;
      },
      commit,
      lockedByOther: (id) => held.has(id),
    }),
  ).result;
  return {
    run: hook.current.run,
    commit,
    at: (id: string) => elements.find((e) => e.id === id) as ShapeElement,
  };
}

afterEach(() => {
  cleanup();
  vi.mocked(track).mockClear();
});

describe('useAlignSelection (livehuddle)', () => {
  it('moves a Room and its Door in one commit, with its telemetry', () => {
    const r = at('room', 'r', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
    const door = at('door', 'door', 252, 383);
    const o = at('room', 'o', 0, 800, { width: 400, height: 300, roomDoor: 'none' });
    const h = harness({ elements: [r, door, o], multi: ['r', 'o'] });
    expect(h.run({ kind: 'align', edge: 'bottom' })).toBe(true);
    expect(h.commit).toHaveBeenCalledTimes(1);
    expect(h.at('r').y).toBe(700);
    expect(h.at('door').y).toBe(1083);
    expect(track).toHaveBeenCalledWith('Element', 'Changed', 'AlignBottom');
  });

  it('keeps a piece another person holds where it is, the rest lining up on it', () => {
    const a = at('plant', 'a', 0, 0);
    const b = at('plant', 'b', 500, 300);
    const h = harness({ elements: [a, b], multi: ['a', 'b'], heldBy: ['a'] });
    h.run({ kind: 'align', edge: 'left' });
    expect([h.at('a').x, h.at('b').x]).toEqual([0, 0]);
  });

  it('offers nothing to a read-only session, and no Distribute under three', () => {
    const els = [at('plant', 'a', 0, 0), at('plant', 'b', 500, 300)];
    const viewer = harness({ elements: els, multi: ['a', 'b'], readOnly: true });
    expect(viewer.run({ kind: 'align', edge: 'left' })).toBe(false);
    expect(viewer.commit).not.toHaveBeenCalled();
    const two = harness({ elements: els, multi: ['a', 'b'] });
    expect(two.run({ kind: 'distribute', axis: 'horizontal' })).toBe(false);
    expect(track).not.toHaveBeenCalled();
  });

  it('offers no Distribute with three selected when one is a Door: two members move', () => {
    const r = at('room', 'r', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
    const door = at('door', 'door', 252, 383);
    const o = at('room', 'o', 900, 800, { width: 400, height: 300, roomDoor: 'none' });
    const h = harness({ elements: [r, door, o], multi: ['r', 'door', 'o'] });
    expect(h.run({ kind: 'distribute', axis: 'horizontal' })).toBe(false);
    expect(h.commit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });
});
