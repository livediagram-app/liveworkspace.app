// @vitest-environment jsdom
import { describePanAndMarquee } from '@liveworkspace/editor-suites/pan-marquee-suite';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCanvasPanAndMarquee } from './useCanvasPanAndMarquee';

// The hook itself is tested with the workbench's.
describePanAndMarquee({
  useCanvasPanAndMarquee,
  sweeps: true,
  arrow: {
    id: 'a',
    type: 'arrow',
    from: { kind: 'free', x: 10, y: 40 },
    to: { kind: 'free', x: 50, y: 20 },
  },
  landsZoomEase: false,
});

describe('useCanvasPanAndMarquee space-held modifier', () => {
  // docs/specs/030-knowledgebase/page-surface.md "No zoom and no panning": outside a drawing zone being edited Space
  // is the page's own (it scrolls), so it is neither held nor taken from the browser.
  it('leaves Space alone where it is not a pan', () => {
    const { result } = renderHook(() =>
      useCanvasPanAndMarquee({
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
        elements: [],
        wrapperRef: { current: null },
        onDeselect: vi.fn(),
        onSelectMarquee: vi.fn(),
        spacePan: false,
      }),
    );
    const event = new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
    expect(result.current.spaceHeld).toBe(false);
    expect(result.current.spaceHeldRef.current).toBe(false);
  });
});
