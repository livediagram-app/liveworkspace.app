// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createShape, type Element, type ShapeKind, type Tab } from '@livediagram/document';
import { resetDragPreviewForTests } from '@/lib/drag-preview';
import {
  setContainerDropTarget,
  useContainerDropTarget,
} from '@liveworkspace/workbench/lib/container-drop-preview';
import { useEditorDrag } from './useEditorDrag';
import type { EditorDragDeps } from './useEditorDrag.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/drag-preview.md "Dropping into a container", through the real drag machine: a canvas drag
// lights whichever container would hold the card where it is now, of every kind, and clears it on release and Escape.

const shape = (
  kind: ShapeKind,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  over = {},
) => ({ ...createShape(kind, x, y), id, width: w, height: h, ...over }) as Element;

// Four containers in a row, 400 wide, and a 20px card far below them.
const BOARD = (): Element[] => [
  shape('frame', 'frame', 0, 0, 400, 400),
  shape('lane', 'lane', 500, 0, 400, 400),
  shape('boundary', 'boundary', 1000, 0, 400, 400),
  shape('stack', 'stack', 1500, 0, 400, 400),
  shape('square', 'folder', 2000, 0, 400, 400, { container: true }),
  shape('square', 'card', 0, 1000, 20, 20),
];

function harness(elements: Element[], layers?: Tab['layers']) {
  let current = elements;
  const history: Element[][] = [];
  const deps = {
    get activeTab() {
      return { id: 't', name: 'Tab', elements: current, layers } as Tab;
    },
    zoomRef: { current: 1 },
    setSelectedId: vi.fn(),
    soloSelectedId: null,
    setSoloSelectedId: vi.fn(),
    readSelection: () => ({ selectedId: 'card', multiSelectedIds: new Set<string>() }),
    setMultiSelectedIds: vi.fn(),
    editingId: null,
    isReadOnly: false,
    layerInertIds: new Set<string>(),
    formatSourceId: null,
    applyFormatFromSource: vi.fn(),
    formatToolActive: false,
    setFormatSourceId: vi.fn(),
    groupSourceId: null,
    completeGrouping: vi.fn(),
    connectSourceId: null,
    connectArrowTo: vi.fn(),
    tick: (m: (els: Element[]) => Element[]) => {
      current = m(current);
    },
    commit: (m: (els: Element[]) => Element[]) => {
      history.push(current);
      current = m(current);
    },
    markCheckpoint: () => {
      history.push(current);
      return history.length;
    },
    cancelToCheckpoint: () => {
      current = history.pop() ?? current;
    },
    autoRebindArrowsRef: { current: false },
    alignmentGuidesRef: { current: false },
    isPinchingRef: { current: false },
    insertGate: { esBoard: false, readOnly: false, tabLocked: false, createBlocked: false },
  } as unknown as EditorDragDeps;
  const view = renderHook(() => useEditorDrag(deps));
  return { ...view, elements: () => current };
}

const START = { x: 10, y: 1010 };

function press(h: ReturnType<typeof harness>) {
  act(() => {
    h.result.current.beginDrag('card', 'move', {
      clientX: START.x,
      clientY: START.y,
      button: 0,
      stopPropagation: vi.fn(),
      preventDefault: vi.fn(),
      currentTarget: document.createElement('div'),
    } as unknown as ReactPointerEvent);
  });
}

// Moves the pointer so the card's centre sits at (x, y).
function moveTo(x: number, y: number) {
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }));
  });
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  act(() => setContainerDropTarget(null));
  resetDragPreviewForTests();
  cleanup();
  vi.unstubAllGlobals();
});

describe('useEditorDrag: the container a drag drops into lights', () => {
  it.each([
    ['frame', 200],
    ['lane', 700],
    ['boundary', 1200],
    ['stack', 1700],
    ['folder', 2200],
  ])('lights the %s while the card is over it, and nothing over open ground', (id, x) => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = harness(BOARD());
    press(h);
    moveTo(x, 200);
    expect(lit.result.current).toBe(id);
    moveTo(x, 700);
    expect(lit.result.current).toBeNull();
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup', { clientX: x, clientY: 700 }));
    });
  });

  it('clears on the drop, and the card lands inside what lit', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = harness(BOARD());
    press(h);
    moveTo(1200, 200);
    expect(lit.result.current).toBe('boundary');
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup', { clientX: 1200, clientY: 200 }));
    });
    expect(lit.result.current).toBeNull();
    const card = h.elements().find((el) => el.id === 'card') as { x: number; y: number };
    expect(card.x + 10).toBe(1200);
    expect(card.y + 10).toBe(200);
  });

  it('clears on Escape', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = harness(BOARD());
    press(h);
    moveTo(200, 200);
    expect(lit.result.current).toBe('frame');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(lit.result.current).toBeNull();
  });
});
