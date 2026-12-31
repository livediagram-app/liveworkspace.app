import type { PanAndMarqueeInput } from '@liveworkspace/workbench/hooks/canvas/useCanvasPanAndMarquee';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { smoothZoomFor } from '@liveworkspace/workbench/lib/smooth-zoom';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Bound, TestElement } from './bindings';

type Start = {
  startClientX: number;
  startClientY: number;
  startOffsetX: number;
  startOffsetY: number;
};
export type PanAndMarqueeBindings = {
  useCanvasPanAndMarquee: Bound<
    [input: PanAndMarqueeInput<never>],
    {
      pan: Start | null;
      setPan: Bound<[next: Start & { movedRef: { current: boolean } }], void>;
      setMarquee: Bound<
        [next: { startX: number; startY: number; currentX: number; currentY: number }],
        void
      >;
    }
  >;
  /** Whether the canvas has anything a sweep takes. */
  sweeps: boolean;
  /** An arrow as the product stores one, from (10, 40) to (50, 20). */
  arrow?: TestElement;
  /** Whether a pan started as a zoom still eases lands the zoom first. */
  landsZoomEase: boolean;
};

/** A product's binding of the pan and marquee hook: what a sweep takes of its elements, and its zoom's ease. */
export function describePanAndMarquee({
  useCanvasPanAndMarquee,
  sweeps,
  arrow,
  landsZoomEase,
}: PanAndMarqueeBindings): void {
  function sweep(element: TestElement, from: [number, number], to: [number, number]) {
    const onSelectMarquee = vi.fn<(hits: Set<string>) => void>();
    const input: PanAndMarqueeInput<TestElement> = {
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      elements: [element],
      wrapperRef: {
        current: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }) },
      } as never,
      onDeselect: vi.fn(),
      onSelectMarquee,
    };
    const hook = renderHook(() => useCanvasPanAndMarquee(input as never));
    act(() =>
      hook.result.current.setMarquee({
        startX: from[0],
        startY: from[1],
        currentX: from[0],
        currentY: from[1],
      }),
    );
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: to[0], clientY: to[1] }));
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: to[0], clientY: to[1] }));
    });
    return onSelectMarquee.mock.calls[0]![0];
  }

  // A rotated element is selected by the box it is drawn in (docs/specs/008-canvas/canvas-and-palette.md "Rotation"):
  // its turned corners, not its unrotated box.
  if (sweeps)
    describe('useCanvasPanAndMarquee rotated elements', () => {
      // A 60 x 10 bar centred on (50, 50), stood upright: drawn across x 45..55, y 20..80.
      const bar = {
        id: 'r',
        type: 'shape',
        shape: 'square',
        x: 20,
        y: 45,
        width: 60,
        height: 10,
        rotation: 90,
      };
      it('selects it when the box holds its drawn corners', () => {
        expect(sweep(bar, [40, 15], [60, 85])).toEqual(new Set(['r']));
      });

      it('leaves it when the box holds only its unrotated footprint', () => {
        expect(sweep(bar, [15, 40], [85, 60])).toEqual(new Set());
      });
    });

  if (arrow)
    describe('useCanvasPanAndMarquee arrows', () => {
      it('selects one held whole, end to end', () => {
        expect(sweep(arrow, [5, 15], [55, 45])).toEqual(new Set([arrow.id]));
      });

      it('leaves one it only clips', () => {
        expect(sweep(arrow, [5, 15], [45, 45])).toEqual(new Set());
      });
    });

  // liveworkspace/docs/specs/011-workbench/smooth-zoom.md: a drag straight after a mouse notch.
  it(`${landsZoomEase ? 'lands' : 'leaves'} an easing zoom as a pan starts`, () => {
    const store = createViewportStore(1);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(ViewportStoreProvider, { store, children });
    const { result } = renderHook(
      () =>
        useCanvasPanAndMarquee({
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          elements: [],
          onDeselect: vi.fn(),
        }),
      { wrapper },
    );
    smoothZoomFor(store).zoomTo(2, { x: 100, y: 0 });
    act(() =>
      result.current.setPan({
        startClientX: 0,
        startClientY: 0,
        startOffsetX: 7,
        startOffsetY: 8,
        movedRef: { current: false },
      }),
    );
    expect(smoothZoomFor(store).running()).toBe(!landsZoomEase);
    expect(result.current.pan?.startOffsetX === 7).toBe(!landsZoomEase);
    smoothZoomFor(store).finish();
  });
}
