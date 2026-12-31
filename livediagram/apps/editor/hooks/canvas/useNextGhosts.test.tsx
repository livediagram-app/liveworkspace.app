// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ConceptShape, type Element } from '@livediagram/document';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { ghostActions } from '@/lib/ghost-actions';
import { ghostKindOf, sharedGhostSlots } from '@/lib/ghost-slots';
import { GHOST_TOUCH_PX } from '@/lib/next-ghosts';
import { useNextGhosts, type GhostSession } from './useNextGhosts';

const pointer = vi.hoisted(() => ({ coarse: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useCoarsePointer', () => ({
  useCoarsePointer: () => pointer.coarse,
}));

// docs/specs/008-canvas/next-item-ghosts.md "Who sees them", share roles: an Editor and a Participant see
// the ghosts of a selected mind node; a Viewer, a session that may not grow, and a locked or inert node do not.

const anyone = { can: (el: Element) => ghostKindOf(el) !== null, add: vi.fn() };
const nobody = { can: () => false, add: vi.fn() };
const NONE: ReadonlySet<string> = new Set();

const root = { ...createShape('mind-node', 0, 0), id: 'root', label: 'Root' };
const kid = {
  ...createShape('mind-node', 314, 0),
  id: 'kid',
  mindParentId: 'root',
};

function ghostsFor(
  elements: Element[],
  selected: string,
  opts: { readOnly?: boolean; session?: Partial<GhostSession> } = {},
) {
  const store = createSelectionStore();
  store.setSelectedId(selected);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SelectionStoreProvider store={store}>{children}</SelectionStoreProvider>
  );
  const session: GhostSession = {
    ghosts: anyone,
    layerInertIds: new Set(),
    ...opts.session,
  };
  const input = {
    elements,
    editingId: null,
    isPaintMode: false,
    tabLocked: false,
    readOnly: opts.readOnly ?? false,
  };
  return renderHook(() => useNextGhosts(input, elements, session, 1), { wrapper }).result.current;
}

afterEach(() => {
  cleanup();
  pointer.coarse = false;
});

describe('useNextGhosts', () => {
  it("gives an Editor the central node's ghost child alone", () => {
    expect(ghostsFor([root], 'root').map((g) => g.key)).toEqual(['child']);
  });

  it('gives a branch a ghost child and sibling', () => {
    expect(ghostsFor([root, kid], 'kid').map((g) => g.key)).toEqual(['child', 'sibling']);
  });

  it('gives a Participant ghosts and a Viewer none', () => {
    expect(
      ghostsFor([root], 'root', { readOnly: true, session: { participantPalette: true } }),
    ).toHaveLength(1);
    expect(ghostsFor([root], 'root', { readOnly: true })).toEqual([]);
  });

  it('shows none without a grower (presenting, the share view, an embed)', () => {
    expect(ghostsFor([root], 'root', { session: { ghosts: undefined } })).toEqual([]);
    expect(ghostsFor([root], 'root', { session: { ghosts: nobody } })).toEqual([]);
  });

  it('shows none on a locked node or one on a locked or hidden layer', () => {
    expect(ghostsFor([{ ...root, locked: true }], 'root')).toEqual([]);
    expect(ghostsFor([root], 'root', { session: { layerInertIds: new Set(['root']) } })).toEqual(
      [],
    );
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
        useNextGhosts(
          { elements: els, editingId: null, isPaintMode: false, tabLocked: false, readOnly: false },
          els,
          { ghosts: anyone, layerInertIds: new Set() },
          GHOST_TOUCH_PX / 440,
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
    expect(ghostsFor([root], 'root', { session: { canvasTool: 'spotlight' } })).toEqual([]);
    expect(ghostsFor([root], 'root', { session: { canvasTool: 'select' } })).toHaveLength(1);
  });

  it('plans once per element list and node', () => {
    const els: Element[] = [root, kid];
    const first = sharedGhostSlots(els, 'kid', NONE);
    expect(sharedGhostSlots(els, 'kid', NONE)).toBe(first);
    expect(sharedGhostSlots(els, 'root', NONE)).not.toBe(first);
  });

  // Every diagram type through the session the editor builds (lib/ghost-actions.ts).
  const session = (readOnly: boolean) =>
    ghostActions({
      elements: () => [],
      readOnly,
      canGrow: () => true,
      growMindNode: vi.fn(),
      growFlowchartStep: vi.fn(),
      appendRow: vi.fn(),
      scrollIntoView: vi.fn(),
    });
  const step = {
    ...createShape('square', 0, 0),
    id: 'step',
    flowchartId: 'step',
    width: 200,
    height: 72,
  } as Element;
  const concept = (kind: ConceptShape) => ({ ...createShape(kind, 0, 0), id: kind }) as Element;
  const CONCEPTS: ConceptShape[] = [
    'layer-stack',
    'pyramid',
    'onion',
    'chevrons',
    'timeline-rail',
    'cycle',
    'hub',
  ];

  it.each([step, ...CONCEPTS.map(concept)].map((el) => [el.id, el] as const))(
    'shows them on %s to an Editor, and to no one when it is locked, on an inert layer or only viewed',
    (id, el) => {
      const editor = session(false);
      expect(ghostsFor([el], id, { session: { ghosts: editor } }).length).toBeGreaterThan(0);
      expect(ghostsFor([{ ...el, locked: true }], id, { session: { ghosts: editor } })).toEqual([]);
      expect(
        ghostsFor([el], id, { session: { ghosts: editor, layerInertIds: new Set([id]) } }),
      ).toEqual([]);
      expect(ghostsFor([el], id, { readOnly: true, session: { ghosts: session(true) } })).toEqual(
        [],
      );
      expect(ghostsFor([el], id, { session: { ghosts: undefined } })).toEqual([]);
    },
  );

  it("gives a Participant a flowchart's ghosts, and not a graphic's: its rows are an Editor's", () => {
    const participant = {
      readOnly: true,
      session: { ghosts: session(true), participantPalette: true },
    };
    expect(ghostsFor([step], 'step', participant)).toHaveLength(2);
    expect(ghostsFor([concept('layer-stack')], 'layer-stack', participant)).toEqual([]);
  });

  it('shows none on any other element, nor on an item that is not selected', () => {
    const square = { ...createShape('square', 0, 0), id: 'sq' } as Element;
    const sankey = { ...createShape('sankey', 0, 0), id: 'sankey' } as Element;
    const sequence = { ...createShape('sequence', 0, 0), id: 'sequence' } as Element;
    const els = [square, sankey, sequence, step];
    for (const id of ['sq', 'sankey', 'sequence'])
      expect(ghostsFor(els, id, { session: { ghosts: session(false) } })).toEqual([]);
  });
});
