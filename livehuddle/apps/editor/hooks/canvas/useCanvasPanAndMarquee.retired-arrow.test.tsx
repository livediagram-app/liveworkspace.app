// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createSticky, type Element } from '@livehuddle/document';
import { storedArrow, storedPinnedArrow } from '@/test/retired-elements';
import { useCanvasPanAndMarquee } from './useCanvasPanAndMarquee';

// What a sweep takes of a stored (retired) arrow (docs/specs/002-project-scope/not-in-livehuddle.md "The element
// engine"): everything it draws, its dashed line and the 160 by 96 card on the line's middle, held whole.
function sweep(elements: Element[], from: [number, number], to: [number, number]) {
  const onSelectMarquee = vi.fn<(hits: Set<string>) => void>();
  const wrapper = document.createElement('div');
  wrapper.getBoundingClientRect = () => ({ left: 0, top: 0, width: 900, height: 900 }) as DOMRect;
  const { result } = renderHook(() =>
    useCanvasPanAndMarquee({
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      elements,
      wrapperRef: { current: wrapper },
      onDeselect: vi.fn(),
      onSelectMarquee,
    }),
  );
  act(() =>
    result.current.setMarquee({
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
  return [...onSelectMarquee.mock.calls[0]![0]];
}

describe('useCanvasPanAndMarquee retired arrows', () => {
  // A short line: its card (x 40 to 200, y 62 to 158) reaches past both ends.
  const short = storedArrow('short', { x: 100, y: 100 }, { x: 140, y: 120 });

  it('selects one whose line and card are held whole', () => {
    expect(sweep([short], [39, 61], [201, 159])).toEqual(['short']);
  });

  it('leaves one whose line is held but whose card is not', () => {
    expect(sweep([short], [90, 90], [150, 130])).toEqual([]);
    expect(sweep([short], [41, 61], [201, 159])).toEqual([]);
    expect(sweep([short], [39, 61], [201, 157])).toEqual([]);
  });

  it('holds a long line to its ends, past the card', () => {
    const long = storedArrow('long', { x: 600, y: 300 }, { x: 100, y: 300 });
    expect(sweep([long], [99, 200], [601, 400])).toEqual(['long']);
    expect(sweep([long], [99, 200], [599, 400])).toEqual([]);
  });

  it('follows the pieces a pinned one was attached to', () => {
    const at = (id: string, x: number): Element => ({
      ...createSticky(x, 300),
      id,
      width: 100,
      height: 100,
    });
    const pinned = storedPinnedArrow('pinned', 'a', 'e', 'b', 'w');
    const elements = [at('a', 100), at('b', 600), pinned];
    // From a's right edge (200, 350) to b's left (600, 350): neither piece is held whole.
    expect(sweep(elements, [199, 290], [601, 410])).toEqual(['pinned']);
    expect(sweep(elements, [201, 290], [601, 410])).toEqual([]);
  });
});
