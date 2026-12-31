// @vitest-environment jsdom
import { describePanAndMarquee } from '@liveworkspace/editor-suites/pan-marquee-suite';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCanvasPanAndMarquee } from './useCanvasPanAndMarquee';

// The hook itself is tested with the workbench's.
describePanAndMarquee({
  useCanvasPanAndMarquee,
  sweeps: false,
  landsZoomEase: true,
});

// A site has nothing to sweep up, so a sweep lets go of the selection as a plain press does.
describe('useCanvasPanAndMarquee marquee release', () => {
  it('deselects however far it swept', () => {
    const onDeselect = vi.fn();
    const { result } = renderHook(() =>
      useCanvasPanAndMarquee({ viewportZoom: 1, setViewportOffset: vi.fn(), onDeselect }),
    );
    act(() => result.current.setMarquee({ startX: 0, startY: 0, currentX: 0, currentY: 0 }));
    act(() => {
      window.dispatchEvent(Object.assign(new Event('pointerup'), { clientX: 200, clientY: 200 }));
    });
    expect(onDeselect).toHaveBeenCalledTimes(1);
    expect(result.current.marquee).toBe(false);
  });
});
