// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createShape, type Element, type ShapeKind, type Tab } from '@livedocuments/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { resetDragPreviewForTests } from '@liveworkspace/document-editor/lib/drag-preview';
import {
  setContainerDropTarget,
  useContainerDropTarget,
} from '@liveworkspace/workbench/lib/container-drop-preview';
import { useEditorDrag } from './useEditorDrag';
import type { EditorDragDeps } from './useEditorDrag.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/drag-preview.md "Dropping into a container", through the real drag machine: a canvas drag
// lights whichever container would hold the card where it is now, and clears it on release, Escape and a cancel.

const shape = (
  kind: ShapeKind,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  over = {},
): Element => ({ ...createShape(kind, x, y), id, width: w, height: h, ...over });

// A container circle, a stack and a container square in a row, 400 wide, a stack inside the circle, and a 20px card
// far below. livedocuments has no frame: its containers are stacks and container shapes.
const BOARD = (): Element[] => [
  shape('circle', 'round', 0, 0, 400, 400, { container: true }),
  shape('stack', 'inner', 20, 20, 100, 100),
  shape('stack', 'stack', 500, 0, 400, 400),
  shape('square', 'folder', 1000, 0, 400, 400, { container: true }),
  shape('square', 'card', 0, 1000, 20, 20),
];

function containerDragHarness(elements: Element[]) {
  let current = elements;
  const history: Element[][] = [];
  const deps = {
    get activeTab() {
      return { id: 't', name: 'Tab', elements: current } as Tab;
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
  } as unknown as EditorDragDeps;
  const view = renderHook(() => useEditorDrag(deps));
  return { ...view, elements: () => current };
}

const START = { x: 10, y: 1010 };
// The scale case's budget for 300 frames, the whole drag machine included: about 160 ms measured on a loaded machine.
const BUDGET_MS = 500;

function press(h: ReturnType<typeof containerDragHarness>) {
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
    ['round', 200],
    ['stack', 700],
    ['folder', 1200],
  ])('lights the %s while the card is over it, and nothing over open ground', (id, x) => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = containerDragHarness(BOARD());
    press(h);
    moveTo(x, 300);
    expect(lit.result.current).toBe(id);
    moveTo(x, 700);
    expect(lit.result.current).toBeNull();
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup', { clientX: x, clientY: 700 }));
    });
  });

  it('lights the innermost container only', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = containerDragHarness(BOARD());
    press(h);
    moveTo(70, 70);
    expect(lit.result.current).toBe('inner');
    moveTo(200, 250);
    expect(lit.result.current).toBe('round');
  });

  it('clears on the drop, and the card lands inside what lit', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = containerDragHarness(BOARD());
    press(h);
    moveTo(700, 300);
    expect(lit.result.current).toBe('stack');
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup', { clientX: 700, clientY: 300 }));
    });
    expect(lit.result.current).toBeNull();
    const card = h.elements().find((el) => el.id === 'card') as { x: number; y: number };
    expect(card.x + 10).toBe(700);
    expect(card.y + 10).toBe(300);
  });

  it('clears on Escape and on a cancelled pointer', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = containerDragHarness(BOARD());
    press(h);
    moveTo(200, 250);
    expect(lit.result.current).toBe('round');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(lit.result.current).toBeNull();
    press(h);
    moveTo(1200, 300);
    expect(lit.result.current).toBe('folder');
    act(() => {
      window.dispatchEvent(new Event('pointercancel'));
    });
    expect(lit.result.current).toBeNull();
  });

  it('lights nothing for a container dragged with its contents', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = containerDragHarness(BOARD());
    act(() => {
      h.result.current.beginDrag('folder', 'move', {
        clientX: 1200,
        clientY: 200,
        button: 0,
        stopPropagation: vi.fn(),
        preventDefault: vi.fn(),
        currentTarget: document.createElement('div'),
      } as unknown as ReactPointerEvent);
    });
    moveTo(1250, 250);
    expect(lit.result.current).toBeNull();
  });
});

// The light is asked once a drag frame (drag-preview.md "Off the per-frame path"): the drop field is worked out once a
// drag, then each frame scans the standing containers. 2,000 elements with 300 containers, 300 drag frames through
// the real drag machine, the light following the card from container to container.
function bigBoard(): Element[] {
  const els: Element[] = [];
  const kinds: ShapeKind[] = ['circle', 'stack', 'square'];
  for (let i = 0; i < 300; i++) {
    const kind = kinds[i % 3]!;
    els.push(
      shape(kind, `c${i}`, (i % 20) * 500, Math.floor(i / 20) * 500, 400, 400, {
        ...(kind === 'stack' ? {} : { container: true }),
      }),
    );
  }
  for (let i = 0; i < 1699; i++)
    els.push(
      shape('square', `b${i}`, (i % 100) * 100 + 40, Math.floor(i / 100) * 100 + 9000, 40, 30),
    );
  els.push(shape('square', 'card', 0, 1000 * 9, 20, 20));
  return els;
}

describe('useEditorDrag: the container light at scale', () => {
  it('keeps 300 drag frames over 300 containers within budget', () => {
    const lit = renderHook(() => useContainerDropTarget());
    const h = containerDragHarness(bigBoard());
    let best = Infinity;
    for (let pass = 0; pass < 3; pass++) {
      act(() => {
        h.result.current.beginDrag('card', 'move', {
          clientX: 10,
          clientY: 9010,
          button: 0,
          stopPropagation: vi.fn(),
          preventDefault: vi.fn(),
          currentTarget: document.createElement('div'),
        } as unknown as ReactPointerEvent);
      });
      best = Math.min(
        best,
        cpuMsOf(() => {
          for (let f = 0; f < 300; f++)
            moveTo(200 + (f % 20) * 500, 200 + Math.floor(f / 20) * 500);
        }),
      );
      expect(lit.result.current).toBe('c299');
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      });
    }
    expect(best).toBeLessThan(cpuBudgetMs(BUDGET_MS));
  });
});
