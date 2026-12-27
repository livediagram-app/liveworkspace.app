// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { expect, it, vi } from 'vitest';
import type { ArrowElement, Element } from '@livedocuments/document';
import { useArrowDragHandlers } from './useArrowDragHandlers';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/arrow-to-arrow.md: a fork takes its trunk's colour, a stock one stored by name too.
it('gives a Shift-dragged fork the trunk’s stock colour', () => {
  const trunk: ArrowElement = {
    id: 'a',
    type: 'arrow',
    from: { kind: 'free', x: 0, y: 0 },
    to: { kind: 'free', x: 100, y: 0 },
    penColour: 'red',
  };
  let elements: Element[] = [trunk];
  const deps = {
    get activeTab() {
      return { id: 't', name: 'Tab', elements };
    },
    formatSourceId: null,
    formatToolActive: false,
    isReadOnly: false,
    layerInertIds: new Set<string>(),
    setSelectedId: vi.fn(),
    commit: (map: (els: Element[]) => Element[]) => {
      elements = map(elements);
    },
  };
  const { result } = renderHook(() =>
    useArrowDragHandlers({
      depsRef: { current: deps },
      setDrag: vi.fn(),
      checkpointPendingRef: { current: false },
      arrowConnectTrackedRef: { current: false },
    } as unknown as Parameters<typeof useArrowDragHandlers>[0]),
  );
  result.current.beginEndpointDrag('a', 'to', {
    clientX: 0,
    clientY: 0,
    shiftKey: true,
  } as ReactPointerEvent);
  expect(elements).toHaveLength(2);
  expect(elements[1]).toMatchObject({ type: 'arrow', penColour: 'red' });
});
