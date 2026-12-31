// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createShape, type ArrowElement, type Element, type Tab } from '@liveknowledge/document';
import { resetDragPreviewForTests } from '@liveworkspace/document-editor/lib/drag-preview';
import {
  historyCommit,
  historyMarkCheckpoint,
  historyTakeBackElement,
  historyTick,
  historyUndo,
  type History,
} from './useDocumentHistory';
import { useEditorDrag } from './useEditorDrag';
import type { EditorDragDeps } from './useEditorDrag.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/canvas-and-palette.md "Escape": a new arrow given up while it is being drawn goes, and leaves
// no undo step; one that lands is one step, however it landed.

const source = { ...createShape('square', 0, 0), id: 'src', width: 100, height: 100 } as Element;

function harness() {
  let history: History = {
    past: [],
    present: [{ id: 't', name: 'Tab', elements: [source] }],
    future: [],
  };
  const on = (m: (els: Element[]) => Element[]) => (tabs: Tab[]) =>
    tabs.map((t) => ({ ...t, elements: m(t.elements) }));
  const deps = {
    get activeTab() {
      return history.present[0]!;
    },
    zoomRef: { current: 1 },
    setSelectedId: vi.fn(),
    readSelection: () => ({ selectedId: 'src', multiSelectedIds: new Set<string>() }),
    setMultiSelectedIds: vi.fn(),
    editingId: null,
    isReadOnly: false,
    layerInertIds: new Set<string>(),
    formatSourceId: null,
    applyFormatFromSource: vi.fn(),
    formatToolActive: false,
    setFormatSourceId: vi.fn(),
    connectSourceId: null,
    connectArrowTo: vi.fn(),
    tick: (m: (els: Element[]) => Element[]) => {
      history = historyTick(history, on(m));
    },
    commit: (m: (els: Element[]) => Element[]) => {
      history = historyCommit(history, on(m));
    },
    markCheckpoint: () => {
      history = historyMarkCheckpoint(history);
    },
    takeBackElement: (id: string) => {
      history = historyTakeBackElement(history, id);
    },
    styleNewElement: <T,>(el: T) => el,
    autoRebindArrowsRef: { current: false },
    alignmentGuidesRef: { current: false },
    isPinchingRef: { current: false },
  } as unknown as EditorDragDeps;
  const view = renderHook(() => useEditorDrag(deps));
  const draw = (opts?: { clickToPlace?: boolean; tapPlaceOutPx?: number }) =>
    act(() => {
      view.result.current.beginAnchorDrag(
        'src',
        'e',
        {
          clientX: 100,
          clientY: 50,
          button: 0,
          shiftKey: false,
          stopPropagation: vi.fn(),
          preventDefault: vi.fn(),
          currentTarget: document.createElement('div'),
        } as unknown as ReactPointerEvent,
        opts,
      );
    });
  return {
    draw,
    deps,
    undo: () => {
      history = historyUndo(history);
    },
    steps: () => history.past.length,
    ids: () => history.present[0]!.elements.map((el) => el.id),
    arrow: () => history.present[0]!.elements.find((el) => el.type === 'arrow') as ArrowElement,
  };
}

const ptr = (type: string, x: number, y: number) =>
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
  });
const escape = () =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(performance.now()); // wall-clock: a fake frame's timestamp, not a budget
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  resetDragPreviewForTests();
  cleanup();
  vi.unstubAllGlobals();
});

describe('useEditorDrag, a new arrow given up', () => {
  it('goes on Escape while it is dragged out, with no undo step', () => {
    const h = harness();
    h.draw();
    ptr('pointermove', 300, 50);
    escape();
    expect(h.ids()).toEqual(['src']);
    expect(h.steps()).toBe(0);
  });

  it('goes on Escape while its end follows the pointer, with no undo step', () => {
    const h = harness();
    h.draw({ clickToPlace: true });
    ptr('pointerup', 100, 50);
    ptr('pointermove', 300, 50);
    escape();
    expect(h.ids()).toEqual(['src']);
    expect(h.steps()).toBe(0);
  });

  it('goes when the system takes the pointer back', () => {
    const h = harness();
    h.draw();
    ptr('pointermove', 300, 50);
    ptr('pointercancel', 300, 50);
    expect(h.ids()).toEqual(['src']);
  });

  it('goes alone when something else changed meanwhile', () => {
    const h = harness();
    h.draw({ clickToPlace: true });
    ptr('pointerup', 100, 50);
    ptr('pointermove', 300, 50);
    h.deps.commit((els) => els.map((el) => (el.id === 'src' ? { ...el, x: 7 } : el)) as Element[]);
    escape();
    expect(h.ids()).toEqual(['src']);
    expect((h.deps.activeTab.elements[0] as { x: number }).x).toBe(7);
    h.undo();
    expect(h.ids()).toEqual(['src']);
  });
});

describe('useEditorDrag, a new arrow landed', () => {
  it('is one step when a tap placed it', () => {
    const h = harness();
    h.draw({ tapPlaceOutPx: 80 });
    ptr('pointerup', 100, 50);
    expect(h.arrow().to).toMatchObject({ kind: 'free', x: 180, y: 50 });
    expect(h.steps()).toBe(1);
    h.undo();
    expect(h.ids()).toEqual(['src']);
  });
});
