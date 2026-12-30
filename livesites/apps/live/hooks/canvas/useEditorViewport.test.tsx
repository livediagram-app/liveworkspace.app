// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEditorViewport } from './useEditorViewport';

const width = window.innerWidth;
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'Date'],
  });
});
afterEach(() => {
  vi.useRealTimers();
  window.innerWidth = width;
});

function setup() {
  window.innerWidth = 400;
  const view = renderHook(() => useEditorViewport());
  const main = document.createElement('main');
  main.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 }) as DOMRect;
  (view.result.current.canvasMainRef as { current: HTMLElement | null }).current = main;
  return { view };
}

// docs/specs/008-canvas/canvas-performance.md "A pan or zoom renders the canvas, not the editor".
describe('useEditorViewport view', () => {
  it('never renders its host for a zoom or a pan, and reads the newest view', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useEditorViewport();
    });
    const before = renders;

    act(() => result.current.setViewportZoom(2));
    act(() => result.current.setViewportOffset({ x: 30, y: -10 }));

    expect(renders).toBe(before);
    expect(result.current.viewport.get()).toEqual({ zoom: 2, offset: { x: 30, y: -10 } });
    expect(result.current.zoomRef.current).toBe(2);
  });
});

// docs/specs/007-editor/live-app.md "The keyboard never hides the caret": what is revealed stays above a phone's on-screen keyboard
// too, which shrinks the visual viewport and leaves the canvas as it was.
describe('useEditorViewport revealing above the on-screen keyboard', () => {
  const reveal = (keyboard: number) => {
    const { view } = setup();
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { offsetTop: 0, height: 800 - keyboard },
    });
    const { zoom: z, offset: off } = view.result.current.viewport.get();
    // A caret at screen y 600: inside the canvas's band (it ends at 800 - 88), under a 350 px keyboard.
    const cy = (600 - 400 * (1 - z)) / z - off.y;
    const cx = (200 - 200 * (1 - z)) / z - off.x;
    act(() => view.result.current.scrollIntoView(cx, cy, 2 / z, 20 / z));
    act(() => {
      vi.advanceTimersByTime(800);
    });
    const after = view.result.current.viewport.get();
    Reflect.deleteProperty(window, 'visualViewport');
    return { before: off.y, after: after.offset.y, z: after.zoom };
  };

  it('leaves a caret the keyboard does not cover where it is', () => {
    const r = reveal(0);
    expect(r.after).toBe(r.before);
  });

  it('pans a caret under the keyboard up above it', () => {
    const r = reveal(350);
    // The caret's foot (620) lands 24 px above the keyboard's top (450).
    expect(r.after).toBeCloseTo(r.before - (620 - (450 - 24)) / r.z, 0);
  });
});

describe('useEditorViewport fitToScreen', () => {
  it('goes back to the origin at 100%', () => {
    const { view } = setup();
    act(() => view.result.current.viewport.setOffset({ x: 7, y: 9 }));
    act(() => view.result.current.fitToScreen());
    expect(view.result.current.viewport.get()).toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
  });
});
