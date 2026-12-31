// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyShapeVariant,
  createArrow,
  createShape,
  layOutPages,
  type Element,
} from '@livedocuments/document';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import {
  clearLocalPreview,
  resetDragPreviewForTests,
  setLocalPreview,
} from '@liveworkspace/document-editor/lib/drag-preview';
import { CanvasElementsLayer } from './CanvasElementsLayer';

// docs/specs/008-canvas/drag-preview.md "The handles never leave the element": what the grips layer draws for an
// element is shifted with it on every frame of a move, before the release. The real views, drawn on a page, where
// PageClip puts a node of its own between the elements and the grips layer (Work Tracker 2058).

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const big = applyShapeVariant(createShape('stat-row', 100, 100), 'big-number') as Element;
const square = createShape('square', 500, 100);
const arrow = createArrow(100, 400, 300, 450);
const BOARD: Element[] = [big, square, arrow];

const PAGE = {
  pages: layOutPages([{ id: 'p1', orientation: 'landscape', kind: 'slide', size: 'slide' }]),
};

function layerProps(elements: Element[], pagesMode: unknown) {
  const NONE = { layout: null, knockouts: [] };
  return {
    elements,
    pagesMode,
    arrowLabels: { renderOf: () => NONE, labelRectOf: () => null, draftLayout: () => null },
    selfParticipant: { id: 'me', name: 'Me', color: '#000000' },
    settings: {},
    remoteCursors: [],
    remoteSelectionsByElement: new Map(),
    laserTrails: createStateStore([]),
    selectionInput: {
      elements,
      editingId: null,
      isPaintMode: false,
      tabLocked: false,
      readOnly: false,
    },
    activeTabId: 't',
    editingId: null,
    hasArrows: true,
    readOnly: false,
    tabLocked: false,
    isPaintMode: false,
    drawDrag: null,
    quickRingOpen: null,
  } as unknown as Parameters<typeof CanvasElementsLayer>[0];
}

function mount(pagesMode: unknown) {
  const store = createSelectionStore();
  const view = render(<CanvasElementsLayer {...layerProps(BOARD, pagesMode)} />, {
    wrapper: ({ children }) => (
      <SelectionStoreProvider store={store}>{children}</SelectionStoreProvider>
    ),
  });
  const gripsLayer = view.container.querySelector('[data-selection-grips]')!;
  return {
    ...view,
    store,
    release: (next: Element[]) =>
      act(() => {
        clearLocalPreview('landed');
        view.rerender(<CanvasElementsLayer {...layerProps(next, pagesMode)} />);
      }),
    // The element's own node, and what the grips layer holds for it.
    body: (id: string) =>
      view.container.querySelector<HTMLElement>(`[data-element-plane] [data-ride-id="${id}"]`)!,
    grips: (id: string) => [...gripsLayer.querySelectorAll<HTMLElement>(`[data-ride-id="${id}"]`)],
    frame: () => gripsLayer.querySelector<HTMLElement>('[data-testid="arrow-move-frame"]')!,
  };
}

const moved = (ids: readonly string[], dx: number, dy: number): Element[] =>
  BOARD.map((el) => {
    if (!ids.includes(el.id)) return el;
    if (el.type !== 'arrow') return { ...el, x: el.x + dx, y: el.y + dy };
    const end = (e: typeof el.from) => (e.kind === 'free' ? { ...e, x: e.x + dx, y: e.y + dy } : e);
    return { ...el, from: end(el.from), to: end(el.to) };
  });

afterEach(() => resetDragPreviewForTests());

describe.each([
  ['on a deck page', PAGE],
  ['off a page', null],
])('the handles of a dragged element, %s', (_where, pagesMode) => {
  it('move with a big number on every frame, and sit on it when it lands', () => {
    const { store, body, grips, release } = mount(pagesMode);
    act(() => store.setSelectedId(big.id));
    expect(grips(big.id)).toHaveLength(1);
    expect(grips(big.id)[0]!.querySelectorAll('[data-canvas-handle]').length).toBeGreaterThan(0);
    for (const k of [1, 2, 3]) {
      act(() => setLocalPreview('t', moved([big.id], 10 * k, 5 * k), BOARD));
      expect(body(big.id).style.translate).toBe(`${10 * k}px ${5 * k}px`);
      expect(grips(big.id)[0]!.style.translate).toBe(`${10 * k}px ${5 * k}px`);
    }
    release(moved([big.id], 30, 15));
    const [frame] = grips(big.id);
    expect(frame!.style.translate).toBe('');
    expect([frame!.style.left, frame!.style.top]).toEqual(['130px', '115px']);
  });

  it('move with a free arrow dragged alone, whose frame is redrawn where it is', () => {
    const { store, frame } = mount(pagesMode);
    act(() => store.setSelectedId(arrow.id));
    const left = parseFloat(frame().style.left);
    act(() => setLocalPreview('t', moved([arrow.id], 12, 8), BOARD));
    expect(parseFloat(frame().style.left) + (parseFloat(frame().style.translate) || 0)).toBe(
      left + 12,
    );
  });

  // A box moving in the same preview (a collaborator's drag beside ours) makes the arrow ride an offset too.
  it('move with a free arrow that rides: its frame, and the grips on its line', () => {
    const { store, body, grips, frame } = mount(pagesMode);
    act(() => store.setSelectedId(arrow.id));
    act(() => setLocalPreview('t', moved([arrow.id, square.id], 12, 8), BOARD));
    expect(body(arrow.id).style.translate).toBe('12px 8px');
    expect(frame().style.translate).toBe('12px 8px');
    for (const g of grips(arrow.id)) expect(g.style.translate).toBe('12px 8px');
  });
});
