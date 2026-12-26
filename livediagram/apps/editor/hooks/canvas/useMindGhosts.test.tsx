// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livediagram/document';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { MIND_GHOST_TOUCH_PX } from '@/lib/mind-ghosts';
import { sharedMindGhostSlots, useMindGhosts, type MindGhostGrowth } from './useMindGhosts';

const pointer = vi.hoisted(() => ({ coarse: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useCoarsePointer', () => ({
  useCoarsePointer: () => pointer.coarse,
}));

// docs/specs/009-elements/mind-node.md "Ghost child and sibling", share roles: an Editor and a Participant see
// the ghosts of a selected mind node; a Viewer, a session that may not grow, and a locked or inert node do not.

const root = { ...createShape('mind-node', 0, 0), id: 'root', label: 'Root' };
const kid = {
  ...createShape('mind-node', 314, 0),
  id: 'kid',
  mindParentId: 'root',
};

function ghostsFor(
  elements: Element[],
  selected: string,
  opts: { readOnly?: boolean; growth?: Partial<MindGhostGrowth> } = {},
) {
  const store = createSelectionStore();
  store.setSelectedId(selected);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SelectionStoreProvider store={store}>{children}</SelectionStoreProvider>
  );
  const growth: MindGhostGrowth = {
    canGrowMindNode: () => true,
    layerInertIds: new Set(),
    ...opts.growth,
  };
  const input = {
    elements,
    editingId: null,
    isPaintMode: false,
    tabLocked: false,
    readOnly: opts.readOnly ?? false,
  };
  return renderHook(() => useMindGhosts(input, elements, growth, 1), { wrapper }).result.current;
}

afterEach(() => {
  cleanup();
  pointer.coarse = false;
});

describe('useMindGhosts', () => {
  it("gives an Editor the central node's ghost child alone", () => {
    expect(ghostsFor([root], 'root').map((g) => g.kind)).toEqual(['child']);
  });

  it('gives a branch a ghost child and sibling', () => {
    expect(ghostsFor([root, kid], 'kid').map((g) => g.kind)).toEqual(['child', 'sibling']);
  });

  it('gives a Participant ghosts and a Viewer none', () => {
    expect(
      ghostsFor([root], 'root', { readOnly: true, growth: { participantPalette: true } }),
    ).toHaveLength(1);
    expect(ghostsFor([root], 'root', { readOnly: true })).toEqual([]);
  });

  it('shows none without a grower (presenting, the share view, an embed)', () => {
    expect(ghostsFor([root], 'root', { growth: { canGrowMindNode: undefined } })).toEqual([]);
    expect(ghostsFor([root], 'root', { growth: { canGrowMindNode: () => false } })).toEqual([]);
  });

  it('shows none on a locked node or one on a locked or hidden layer', () => {
    expect(ghostsFor([{ ...root, locked: true }], 'root')).toEqual([]);
    expect(ghostsFor([root], 'root', { growth: { layerInertIds: new Set(['root']) } })).toEqual([]);
  });

  it('pads the targets to a finger on a touch screen', () => {
    // At 10% the 80px-tall ghost is 8px on screen: by finger it reaches a box 100px below it, so it is a chip.
    const below = { ...createShape('square', 314, 220), id: 'below' } as Element;
    pointer.coarse = true;
    const store = createSelectionStore();
    store.setSelectedId('root');
    const els: Element[] = [root, below];
    const touch = renderHook(
      () =>
        useMindGhosts(
          { elements: els, editingId: null, isPaintMode: false, tabLocked: false, readOnly: false },
          els,
          { canGrowMindNode: () => true, layerInertIds: new Set() },
          MIND_GHOST_TOUCH_PX / 440,
        ),
      {
        wrapper: ({ children }) => (
          <SelectionStoreProvider store={store}>{children}</SelectionStoreProvider>
        ),
      },
    ).result.current;
    expect(touch[0]!.form).toBe('chip');
  });

  it('shows none while a tool leaves the elements inert (Spotlight, Laser, Isometric)', () => {
    expect(ghostsFor([root], 'root', { growth: { canvasTool: 'spotlight' } })).toEqual([]);
    expect(ghostsFor([root], 'root', { growth: { canvasTool: 'select' } })).toHaveLength(1);
  });

  it('plans once per element list and node', () => {
    const els: Element[] = [root, kid];
    const first = sharedMindGhostSlots(els, 'kid');
    expect(sharedMindGhostSlots(els, 'kid')).toBe(first);
    expect(sharedMindGhostSlots(els, 'root')).not.toBe(first);
  });
});
