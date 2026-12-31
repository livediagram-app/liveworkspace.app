// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createShape, type ArrowElement, type Element, type Tab } from '@liveknowledge/document';
import { resetDragPreviewForTests } from '@liveworkspace/document-editor/lib/drag-preview';
import { useEditorDrag } from './useEditorDrag';
import type { EditorDragDeps } from './useEditorDrag.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/006-document/layers.md "Visibility": nothing on a hidden layer is a snap target, so an arrow end never
// pins to, and a moved box never lines up with, something no one can see. A locked layer stays a target: a sequence
// diagram's messages hang off its locked lifelines.

const LAYERS: Tab['layers'] = [
  { id: 'hidden', name: 'Hidden', visible: false },
  { id: 'shut', name: 'Locked', locked: true },
  { id: 'open', name: 'Content' },
];

const box = (id: string, x: number, y: number, layerId: string) =>
  ({ ...createShape('square', x, y), id, width: 100, height: 100, layerId }) as Element;

const BOARD = (): Element[] => [
  // Its west anchor is at (300, 150).
  box('ghost', 300, 100, 'hidden'),
  // Its west anchor is at (700, 450).
  box('lifeline', 700, 400, 'shut'),
  {
    id: 'a',
    type: 'arrow',
    layerId: 'open',
    from: { kind: 'free', x: 0, y: 150 },
    to: { kind: 'free', x: 100, y: 150 },
  },
  box('mover', 0, 1000, 'open'),
];

function harness(elements: Element[], selectedId: string) {
  let current = elements;
  const history: Element[][] = [];
  const deps = {
    get activeTab() {
      return { id: 't', name: 'Tab', elements: current, layers: LAYERS } as Tab;
    },
    zoomRef: { current: 1 },
    setSelectedId: vi.fn(),
    soloSelectedId: null,
    setSoloSelectedId: vi.fn(),
    readSelection: () => ({ selectedId, multiSelectedIds: new Set<string>() }),
    setMultiSelectedIds: vi.fn(),
    editingId: null,
    isReadOnly: false,
    layerInertIds: new Set<string>(['ghost', 'lifeline']),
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
    alignmentGuidesRef: { current: true },
    isPinchingRef: { current: false },
    insertGate: { esBoard: false, readOnly: false, tabLocked: false, createBlocked: false },
  } as unknown as EditorDragDeps;
  const view = renderHook(() => useEditorDrag(deps));
  return { ...view, elements: () => current };
}

const START = { x: 500, y: 500 };
const press = () =>
  ({
    clientX: START.x,
    clientY: START.y,
    button: 0,
    stopPropagation: vi.fn(),
    preventDefault: vi.fn(),
    currentTarget: document.createElement('div'),
  }) as unknown as ReactPointerEvent;

function moveAndRelease(dx: number, dy: number) {
  act(() => {
    window.dispatchEvent(
      new MouseEvent('pointermove', { clientX: START.x + dx, clientY: START.y + dy }),
    );
  });
  act(() => {
    window.dispatchEvent(
      new MouseEvent('pointerup', { clientX: START.x + dx, clientY: START.y + dy }),
    );
  });
}

function dragArrowHead(dx: number, dy: number): ArrowElement {
  const h = harness(BOARD(), 'a');
  act(() => h.result.current.beginEndpointDrag('a', 'to', press()));
  moveAndRelease(dx, dy);
  return h.elements().find((el) => el.id === 'a') as ArrowElement;
}

function dragMover(dx: number): number {
  const h = harness(BOARD(), 'mover');
  act(() => h.result.current.beginDrag('mover', 'move', press()));
  moveAndRelease(dx, 0);
  const mover = h.elements().find((el) => el.id === 'mover');
  return mover && mover.type !== 'arrow' ? mover.x : NaN;
}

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

describe('useEditorDrag: hidden layers are not snap targets', () => {
  it('leaves an arrow end free beside an anchor on a hidden layer', () => {
    // The head moves from (100, 150) to (298, 150), 2px from the hidden box's west anchor.
    const arrow = dragArrowHead(198, 0);
    expect(arrow.to.kind).toBe('free');
  });

  it('pins an arrow end to an anchor on a locked layer', () => {
    // The head moves to (698, 450), 2px from the locked lifeline's west anchor.
    const arrow = dragArrowHead(598, 300);
    expect(arrow.to).toMatchObject({ kind: 'pinned', elementId: 'lifeline', anchor: 'w' });
  });

  it('never lines a moved box up with a box on a hidden layer', () => {
    // 297 is 3px from the hidden box's left edge (300).
    expect(dragMover(297)).toBe(297);
  });

  it('lines a moved box up with a box on a locked layer', () => {
    // 697 is 3px from the locked lifeline's left edge (700).
    expect(dragMover(697)).toBe(700);
  });
});
