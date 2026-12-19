// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createShape, type ArrowElement, type Element, type Tab } from '@livediagram/document';
import type { PendingDraw } from '@/lib/draw-mode';
import { useArrowConnect } from './useArrowConnect';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// Click-to-connect (docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow"): the source rides the armed
// arrow intent, and the arrow it draws off a mind node or a flowchart step starts at the exact anchor
// (docs/specs/008-canvas/arrow-anchors.md).

function setup(from: Element, selected: string | null = from.id) {
  const to = { ...createShape('square', 400, 0), id: 'to' };
  let tabs: Tab[] = [{ id: 't', name: 'Tab', elements: [from, to] }];
  let pendingDraw: PendingDraw | null = null;
  const beginDraw = vi.fn((intent: PendingDraw) => {
    pendingDraw = intent;
  });
  const cancelDraw = vi.fn(() => {
    pendingDraw = null;
  });
  const { result, rerender } = renderHook(() =>
    useArrowConnect({
      editsBlocked: false,
      activeId: 't',
      activeTab: tabs[0]!,
      readSelection: () => ({ selectedId: selected, multiSelectedIds: new Set<string>() }),
      setSelectedId: vi.fn(),
      beginDraw,
      pendingDraw,
      cancelDraw,
      commitTabs: (fn) => {
        tabs = fn(tabs);
      },
      styleNewElement: (el) => el,
    }),
  );
  return {
    result,
    rerender,
    beginDraw,
    cancelDraw,
    arrow: () => tabs[0]!.elements.find((e): e is ArrowElement => e.type === 'arrow'),
    pending: () => pendingDraw,
  };
}

function connect(from: Element): ArrowElement {
  const s = setup(from);
  act(() => s.result.current.addArrow());
  s.rerender();
  act(() => s.result.current.connectArrowTo('to'));
  return s.arrow()!;
}

describe('useArrowConnect', () => {
  it('starts an arrow off a mind node or a flowchart step at the exact anchor', () => {
    const mind = { ...createShape('mind-node', 0, 0), id: 'from' } as Element;
    expect(connect(mind).exactStart).toBe(true);
    const step = { ...createShape('square', 0, 0), id: 'from', flowchartId: 'from' } as Element;
    expect(connect(step).exactStart).toBe(true);
  });

  it('leaves an arrow off a plain box to fan', () => {
    expect(connect({ ...createShape('square', 0, 0), id: 'from' }).exactStart).toBeUndefined();
  });

  it('arms the arrow draw with the selected shape as its source, so a press on it can drag out', () => {
    const s = setup({ ...createShape('square', 0, 0), id: 'from' });
    act(() => s.result.current.addArrow('none'));
    expect(s.beginDraw).toHaveBeenCalledWith({ type: 'arrow', ends: 'none', connectFrom: 'from' });
    s.rerender();
    expect(s.result.current.connectSourceId).toBe('from');
  });

  it('arms the plain draw with nothing selected', () => {
    const s = setup({ ...createShape('square', 0, 0), id: 'from' }, null);
    act(() => s.result.current.addArrow());
    expect(s.beginDraw).toHaveBeenCalledWith({ type: 'arrow', ends: 'to' });
    s.rerender();
    expect(s.result.current.connectSourceId).toBeNull();
    // Nothing armed to cancel: the plain draw is left alone.
    act(() => s.result.current.cancelConnect());
    expect(s.cancelDraw).not.toHaveBeenCalled();
  });

  it('cancels the armed connect by putting the draw down', () => {
    const s = setup({ ...createShape('square', 0, 0), id: 'from' });
    act(() => s.result.current.addArrow());
    s.rerender();
    act(() => s.result.current.cancelConnect());
    expect(s.cancelDraw).toHaveBeenCalledTimes(1);
    expect(s.pending()).toBeNull();
  });

  it('draws nothing when the press lands back on the source, and disarms', () => {
    const s = setup({ ...createShape('square', 0, 0), id: 'from' });
    act(() => s.result.current.addArrow());
    s.rerender();
    act(() => s.result.current.connectArrowTo('from'));
    expect(s.arrow()).toBeUndefined();
    expect(s.cancelDraw).toHaveBeenCalled();
  });

  it('keeps the armed line look on the connector', () => {
    const s = setup({ ...createShape('square', 0, 0), id: 'from' });
    act(() => s.result.current.addArrow('none'));
    s.rerender();
    act(() => s.result.current.connectArrowTo('to'));
    expect(s.arrow()).toMatchObject({
      arrowEnds: 'none',
      from: { kind: 'pinned', elementId: 'from', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'to', anchor: 'w' },
    });
  });
});
